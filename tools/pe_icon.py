#!/usr/bin/env python3
"""Embed PNG ICO resources in a PE using only the Python standard library.

embed_icon modifies its executable atomically after independent read-back checks.
verify_icon raises ValueError on malformed PE/ICO data or any icon mismatch.
Authenticode bytes in an overlay are retained, but their now-invalid directory is
cleared. Code/data sections, non-icon resources and overlay bytes are checked
before replacement; unsupported layouts fail without changing the input file.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import shutil
import struct
import tempfile
from dataclasses import dataclass, field
from typing import BinaryIO
import zlib


MAX_RESOURCE = 256 * 1024 * 1024
PNG_SIGNATURE = b'\x89PNG\r\n\x1a\n'


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def _align(value: int, alignment: int) -> int:
    return (value + alignment - 1) & -alignment


def _u32(value: int) -> int:
    _require(0 <= value <= 0xffffffff, 'PE field exceeds its 32-bit range')
    return value


def _sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _read(stream: BinaryIO, offset: int, size: int) -> bytes:
    _require(offset >= 0 and size >= 0, 'Negative file range')
    stream.seek(offset)
    data = stream.read(size)
    _require(len(data) == size, 'Truncated PE data')
    return data


def _hash_range(stream: BinaryIO, offset: int, size: int) -> str:
    stream.seek(offset)
    digest = hashlib.sha256()
    while size:
        chunk = stream.read(min(size, 1024 * 1024))
        _require(bool(chunk), 'Truncated PE while hashing')
        digest.update(chunk)
        size -= len(chunk)
    return digest.hexdigest()


@dataclass
class _Leaf:
    data: bytes
    codepage: int = 0
    reserved: int = 0


@dataclass
class _Directory:
    metadata: tuple[int, int, int, int] = (0, 0, 0, 0)
    children: dict = field(default_factory=dict)


@dataclass
class _Section:
    name: str
    virtual_size: int
    rva: int
    raw_size: int
    raw: int
    flags: int
    header: int


class _PE:
    def __init__(self, stream: BinaryIO):
        self.stream = stream
        stream.seek(0, os.SEEK_END)
        self.size = stream.tell()
        _require(_read(stream, 0, 2) == b'MZ', 'Not a DOS/PE executable')
        self.pe = struct.unpack('<I', _read(stream, 60, 4))[0]
        _require(self.pe >= 64 and _read(stream, self.pe, 4) == b'PE\0\0', 'Missing PE signature')
        coff = struct.unpack('<HHIIIHH', _read(stream, self.pe + 4, 20))
        self.machine, self.section_count = coff[:2]
        self.optional_size = coff[5]
        self.optional = self.pe + 24
        optional = _read(stream, self.optional, self.optional_size)
        magic = struct.unpack_from('<H', optional)[0]
        _require(magic in (0x10b, 0x20b), 'Unsupported PE optional header')
        directory_relative = 112 if magic == 0x20b else 96
        _require(len(optional) >= directory_relative, 'Truncated optional header')
        count = struct.unpack_from('<I', optional, directory_relative - 4)[0]
        _require(3 <= count <= 16 and directory_relative + count * 8 <= len(optional),
                 'Invalid PE data directory count')
        self.directories = [struct.unpack_from('<II', optional, directory_relative + i * 8)
                            for i in range(count)]
        self.directory_offset = self.optional + directory_relative
        self.section_alignment, self.file_alignment = struct.unpack_from('<II', optional, 32)
        _require(all(x > 0 and x & (x - 1) == 0
                     for x in (self.section_alignment, self.file_alignment))
                 and self.section_alignment >= self.file_alignment, 'Invalid PE alignment')
        self.image_size, self.headers_size = struct.unpack_from('<II', optional, 56)
        self.table = self.optional + self.optional_size
        _require(0 < self.section_count <= 96, 'Unsupported PE section count')
        _require(self.table + self.section_count * 40 <= self.headers_size <= self.size,
                 'Invalid PE section table/header size')
        self.sections = []
        for i in range(self.section_count):
            offset = self.table + i * 40
            header = _read(stream, offset, 40)
            name = header[:8].split(b'\0')[0].decode('ascii', 'replace')
            vs, rva, raw_size, raw = struct.unpack_from('<IIII', header, 8)
            flags = struct.unpack_from('<I', header, 36)[0]
            _require(raw_size == 0 or (raw >= self.headers_size and raw + raw_size <= self.size),
                     'PE section outside file')
            self.sections.append(_Section(name, vs, rva, raw_size, raw, flags, offset))
        physical = sorted((s.raw, s.raw + s.raw_size) for s in self.sections if s.raw_size)
        virtual = sorted((s.rva, s.rva + max(s.raw_size, s.virtual_size)) for s in self.sections
                         if max(s.raw_size, s.virtual_size))
        for ranges in (physical, virtual):
            _require(all(a[1] <= b[0] for a, b in zip(ranges, ranges[1:])), 'Overlapping PE sections')
        self.raw_end = max([self.headers_size] + [s.raw + s.raw_size for s in self.sections if s.raw_size])
        self.resource_rva, self.resource_size = self.directories[2]
        self.certificate = self.directories[4] if count > 4 else (0, 0)
        if any(self.certificate):
            start, length = self.certificate
            _require(start > 0 and length > 0 and start + length <= self.size,
                     'Invalid Authenticode file range')

    def rva_offset(self, rva: int, size: int) -> int:
        _require(0 <= rva <= 0xffffffff and 0 <= size <= MAX_RESOURCE, 'Invalid RVA range')
        if rva < self.headers_size and rva + size <= self.headers_size:
            return rva
        for section in self.sections:
            relative = rva - section.rva
            if 0 <= relative and relative + size <= section.raw_size:
                return section.raw + relative
        raise ValueError('PE RVA does not map to file bytes')

    def resources(self) -> _Directory:
        if self.resource_rva == 0 and self.resource_size == 0:
            return _Directory()
        _require(self.resource_rva > 0 and 16 <= self.resource_size <= MAX_RESOURCE,
                 'Invalid PE resource directory')
        start = self.rva_offset(self.resource_rva, self.resource_size)
        blob = _read(self.stream, start, self.resource_size)
        active = set()
        nodes = 0
        payload_size = 0

        def part(offset, length):
            _require(offset >= 0 and offset + length <= len(blob), 'Resource pointer outside directory')
            return blob[offset:offset + length]

        def directory(offset, depth):
            nonlocal nodes, payload_size
            nodes += 1
            _require(depth <= 16 and nodes <= 65536 and offset not in active,
                     'Cyclic or excessive PE resource tree')
            active.add(offset)
            chars, stamp, major, minor, named, ids = struct.unpack('<IIHHHH', part(offset, 16))
            entries = part(offset + 16, (named + ids) * 8)
            result = _Directory((chars, stamp, major, minor))
            for i in range(named + ids):
                name, child = struct.unpack_from('<II', entries, i * 8)
                if name & 0x80000000:
                    string_offset = name & 0x7fffffff
                    count = struct.unpack('<H', part(string_offset, 2))[0]
                    key = part(string_offset + 2, count * 2).decode('utf-16le')
                else:
                    key = name
                _require(key not in result.children, 'Duplicate PE resource identifier')
                child_offset = child & 0x7fffffff
                if child & 0x80000000:
                    value = directory(child_offset, depth + 1)
                else:
                    rva, size, codepage, reserved = struct.unpack('<IIII', part(child_offset, 16))
                    payload_size += size
                    _require(payload_size <= MAX_RESOURCE, 'Excessive PE resource payload')
                    data = _read(self.stream, self.rva_offset(rva, size), size)
                    value = _Leaf(data, codepage, reserved)
                result.children[key] = value
            active.remove(offset)
            return result

        return directory(0, 0)


def _png_dimensions(data: bytes) -> tuple[int, int]:
    _require(data.startswith(PNG_SIGNATURE), 'ICO image is not PNG')
    offset, dimensions, saw_data = 8, None, False
    while offset < len(data):
        _require(offset + 12 <= len(data), 'Truncated PNG chunk')
        length = struct.unpack_from('>I', data, offset)[0]
        kind = data[offset + 4:offset + 8]
        end = offset + 12 + length
        _require(end <= len(data), 'Truncated PNG payload')
        payload = data[offset + 8:offset + 8 + length]
        crc = struct.unpack_from('>I', data, offset + 8 + length)[0]
        _require(zlib.crc32(kind + payload) & 0xffffffff == crc, 'PNG CRC mismatch')
        if dimensions is None:
            _require(kind == b'IHDR' and length == 13, 'Missing PNG IHDR')
            dimensions = struct.unpack_from('>II', payload)
        elif kind == b'IHDR':
            raise ValueError('Duplicate PNG IHDR')
        if kind == b'IDAT':
            saw_data = True
        if kind == b'IEND':
            _require(length == 0 and end == len(data) and saw_data, 'Invalid PNG end/data chunks')
            return dimensions
        offset = end
    raise ValueError('Missing PNG IEND')


def _ico(path: Path) -> tuple[bytes, list[tuple[bytes, bytes]]]:
    _require(path.stat().st_size <= 16 * 1024 * 1024, 'ICO exceeds 16 MiB')
    data = path.read_bytes()
    _require(len(data) >= 6, 'Truncated ICO header')
    reserved, kind, count = struct.unpack_from('<HHH', data)
    _require(reserved == 0 and kind == 1 and 0 < count <= 256, 'Invalid ICO header')
    _require(6 + count * 16 <= len(data), 'Truncated ICO entries')
    entries = []
    for i in range(count):
        offset = 6 + i * 16
        w, h, colors, unused, planes, bpp, length, start = struct.unpack_from('<BBBBHHII', data, offset)
        _require(unused == 0 and planes in (0, 1) and 0 <= bpp <= 64, 'Invalid ICO entry')
        _require(start >= 6 + count * 16 and length > 0 and start + length <= len(data),
                 'ICO image outside file')
        image = data[start:start + length]
        _require(_png_dimensions(image) == (w or 256, h or 256), 'ICO/PNG dimensions disagree')
        # The first 12 bytes are shared by ICONDIRENTRY and GRPICONDIRENTRY.
        entries.append((data[offset:offset + 12], image))
    return data, entries


def _group(entries) -> bytes:
    return struct.pack('<HHH', 0, 1, len(entries)) + b''.join(
        header + struct.pack('<H', i + 1) for i, (header, _) in enumerate(entries))


def _sorted_children(directory: _Directory):
    return sorted(directory.children.items(), key=lambda pair: (0, pair[0])
                  if isinstance(pair[0], str) else (1, pair[0]))


def _non_icons(root: _Directory) -> str:
    digest = hashlib.sha256()

    def visit(node):
        if isinstance(node, _Leaf):
            digest.update(b'L' + struct.pack('<III', node.codepage, node.reserved, len(node.data)))
            digest.update(node.data)
        else:
            digest.update(b'D' + struct.pack('<IIHHI', *node.metadata, len(node.children)))
            for key, child in _sorted_children(node):
                if isinstance(key, str):
                    text = key.encode('utf-16le')
                    digest.update(b'S' + struct.pack('<I', len(text)) + text)
                else:
                    digest.update(b'I' + struct.pack('<I', key))
                visit(child)
    visit(_Directory(root.metadata, {k: v for k, v in root.children.items() if k not in (3, 14)}))
    return digest.hexdigest()


def _replace_icons(root: _Directory, entries) -> None:
    old_groups = root.children.get(14, _Directory())
    old_icons = root.children.get(3, _Directory())
    _require(isinstance(old_groups, _Directory) and isinstance(old_icons, _Directory),
             'Malformed icon resource type')
    groups = _Directory(old_groups.metadata)
    languages = set()
    payload = _group(entries)
    for name, group in old_groups.children.items():
        _require(isinstance(group, _Directory) and bool(group.children), 'Malformed icon group')
        replacement = _Directory(group.metadata)
        for language, leaf in group.children.items():
            _require(isinstance(leaf, _Leaf), 'Malformed icon group language')
            languages.add(language)
            replacement.children[language] = _Leaf(payload, leaf.codepage, leaf.reserved)
        groups.children[name] = replacement
    if not groups.children:
        languages.add(1033)
        groups.children[1] = _Directory(children={1033: _Leaf(payload)})
    icons = _Directory(old_icons.metadata)
    for i, (_, image) in enumerate(entries, 1):
        icons.children[i] = _Directory(children={language: _Leaf(image) for language in languages})
    root.children[3], root.children[14] = icons, groups


def _serialize(root: _Directory, base_rva: int) -> bytes:
    directories, leaves, strings = [], [], {}
    cursor = 0

    def gather(node):
        nonlocal cursor
        node_offset = cursor
        children = _sorted_children(node)
        cursor += 16 + len(children) * 8
        directories.append((node, node_offset))
        for name, child in children:
            if isinstance(name, str):
                strings.setdefault(name, None)
            if isinstance(child, _Directory):
                gather(child)
            else:
                leaves.append(child)
    gather(root)
    directory_offsets = {id(node): offset for node, offset in directories}
    for name in strings:
        cursor = _align(cursor, 2)
        text = name.encode('utf-16le')
        _require(len(text) // 2 <= 65535, 'Resource name too long')
        strings[name] = cursor
        cursor += 2 + len(text)
    cursor = _align(cursor, 4)
    leaf_offsets = {}
    for leaf in leaves:
        leaf_offsets[id(leaf)] = cursor
        cursor += 16
    payload_offsets = {}
    for leaf in leaves:
        cursor = _align(cursor, 4)
        payload_offsets[id(leaf)] = cursor
        cursor += len(leaf.data)
    _require(cursor <= MAX_RESOURCE, 'Rebuilt PE resources exceed limit')
    _u32(base_rva + cursor)
    data = bytearray(cursor)
    for node, offset in directories:
        children = _sorted_children(node)
        named = sum(isinstance(key, str) for key in node.children)
        _require(named <= 65535 and len(children) - named <= 65535, 'Too many resource children')
        struct.pack_into('<IIHHHH', data, offset, *node.metadata, named, len(children) - named)
        for i, (key, child) in enumerate(children):
            name = 0x80000000 | strings[key] if isinstance(key, str) else key
            _require(isinstance(key, str) or 0 <= key < 0x80000000, 'Invalid resource numeric identifier')
            target = (0x80000000 | directory_offsets[id(child)]) if isinstance(child, _Directory) else leaf_offsets[id(child)]
            struct.pack_into('<II', data, offset + 16 + i * 8, name, target)
    for name, offset in strings.items():
        text = name.encode('utf-16le')
        struct.pack_into('<H', data, offset, len(text) // 2)
        data[offset + 2:offset + 2 + len(text)] = text
    for leaf in leaves:
        offset = payload_offsets[id(leaf)]
        struct.pack_into('<IIII', data, leaf_offsets[id(leaf)], base_rva + offset,
                         len(leaf.data), leaf.codepage, leaf.reserved)
        data[offset:offset + len(leaf.data)] = leaf.data
    return bytes(data)


def _verify(pe: _PE, ico_data: bytes, entries) -> dict:
    root = pe.resources()
    icons, groups = root.children.get(3), root.children.get(14)
    _require(isinstance(icons, _Directory) and isinstance(groups, _Directory) and bool(groups.children),
             'Missing icon image/group resources')
    _require(set(icons.children) == set(range(1, len(entries) + 1)), 'Unexpected RT_ICON identifiers')
    languages, group_count = set(), 0
    for group in groups.children.values():
        _require(isinstance(group, _Directory) and bool(group.children), 'Invalid RT_GROUP_ICON tree')
        for language, leaf in group.children.items():
            _require(isinstance(leaf, _Leaf) and leaf.data == _group(entries), 'Icon group differs from ICO')
            languages.add(language)
            group_count += 1
    for i, (_, image) in enumerate(entries, 1):
        directory = icons.children[i]
        _require(isinstance(directory, _Directory) and set(directory.children) == languages,
                 'Icon image language set differs from groups')
        for leaf in directory.children.values():
            _require(isinstance(leaf, _Leaf) and leaf.data == image, 'RT_ICON PNG differs from ICO')
    return {'verified': True, 'icon_count': len(entries), 'group_language_count': group_count,
            'dimensions': [list(_png_dimensions(image)) for _, image in entries],
            'ico_sha256': _sha(ico_data), 'png_sha256': [_sha(image) for _, image in entries],
            'resource_rva': pe.resource_rva, 'resource_size': pe.resource_size,
            'authenticode_signature_present': any(pe.certificate)}


def verify_icon(executable: Path, ico: Path) -> dict:
    """Read actual PE resources and compare every group/image with the PNG ICO."""
    ico_data, entries = _ico(Path(ico))
    with Path(executable).open('rb') as stream:
        pe = _PE(stream)
        result = _verify(pe, ico_data, entries)
        result['executable_sha256'] = _hash_range(stream, 0, pe.size)
        return result


def _resource_section(pe: _PE):
    for i, section in enumerate(pe.sections):
        if section.rva <= pe.resource_rva < section.rva + section.raw_size:
            return i
    return None


def _can_reuse(pe: _PE, index, length: int) -> bool:
    if index is None:
        return False
    section = pe.sections[index]
    if (section.name != '.rsrc' or pe.resource_rva != section.rva or length > section.raw_size
            or section.flags & 0xa0000020 or not section.flags & 0x40
            or pe.resource_size > section.raw_size):
        return False
    # Decline to overwrite unexplained trailing bytes or directories sharing .rsrc.
    if any(_read(pe.stream, section.raw + pe.resource_size, section.raw_size - pe.resource_size)):
        return False
    if any(_read(pe.stream, section.header + 24, 12)):
        return False
    for i, (rva, size) in enumerate(pe.directories):
        if i not in (2, 4) and rva and rva < section.rva + section.raw_size and rva + max(1, size) > section.rva:
            return False
    return True


def _copy_bytes(source: BinaryIO, output: BinaryIO, size: int) -> None:
    while size:
        chunk = source.read(min(size, 1024 * 1024))
        _require(bool(chunk), 'PE changed while copying')
        output.write(chunk)
        size -= len(chunk)


def embed_icon(executable: Path, ico: Path) -> dict:
    """Replace RT_ICON/RT_GROUP_ICON, then atomically publish the checked PE.

    Return only JSON-serializable values. Any invalid input or preservation
    failure raises ValueError/OSError and leaves the original executable intact.
    """
    executable, ico = Path(executable).resolve(strict=True), Path(ico).resolve(strict=True)
    _require(executable != ico and executable.is_file(), 'Executable and ICO must be different files')
    ico_data, entries = _ico(ico)
    before_stat = executable.stat()
    temporary = None
    try:
        with executable.open('rb') as source:
            pe = _PE(source)
            tree = pe.resources()
            non_icons_before = _non_icons(tree)
            resource_index = _resource_section(pe)
            section_hashes = [_hash_range(source, section.raw, section.raw_size) for section in pe.sections]
            original_sha = _hash_range(source, 0, pe.size)
            overlay_size = pe.size - pe.raw_end
            overlay_sha = _hash_range(source, pe.raw_end, overlay_size)
            _replace_icons(tree, entries)
            blob = _serialize(tree, pe.resource_rva)
            reuse = _can_reuse(pe, resource_index, len(blob))
            sections = list(pe.sections)
            delta = 0
            if reuse:
                old = sections[resource_index]
                new = _Section(old.name, max(old.virtual_size, len(blob)), old.rva,
                               old.raw_size, old.raw, old.flags, old.header)
                sections[resource_index] = new
            else:
                _require(pe.section_count < 96, 'No PE section count capacity')
                header = pe.table + pe.section_count * 40
                first_raw = min([pe.headers_size] + [s.raw for s in pe.sections if s.raw_size])
                _require(header + 40 <= first_raw and not any(_read(source, header, 40)),
                         'No unused PE section header capacity')
                rva = _align(max(s.rva + max(s.virtual_size, s.raw_size) for s in sections), pe.section_alignment)
                blob = _serialize(tree, rva)
                raw = _align(pe.raw_end, pe.file_alignment)
                raw_size = _align(len(blob), pe.file_alignment)
                _u32(raw + raw_size)
                _u32(rva + len(blob))
                name = next((x for x in ('.rsrc2', '.icores', '.icons') if x not in {s.name for s in sections}), None)
                _require(name is not None, 'No unused resource section name')
                new = _Section(name, len(blob), rva, raw_size, raw, 0x40000040, header)
                sections.append(new)
                delta = raw + raw_size - pe.raw_end
                # Debug PointerToRawData fields live in other sections. Refuse a
                # layout that would require changing those preserved bytes.
                if len(pe.directories) > 6 and all(pe.directories[6]):
                    debug_rva, debug_size = pe.directories[6]
                    _require(debug_size % 28 == 0, 'Malformed PE debug directory')
                    debug = _read(source, pe.rva_offset(debug_rva, debug_size), debug_size)
                    for offset in range(0, len(debug), 28):
                        size, _, pointer = struct.unpack_from('<III', debug, offset + 16)
                        _require(not size or pointer < pe.raw_end,
                                 'Overlay debug data prevents byte-preserving section insertion')
            image_size = max(pe.image_size, _align(max(s.rva + max(s.virtual_size, s.raw_size)
                                                       for s in sections), pe.section_alignment))
            initialized_size = sum(s.raw_size for s in sections if s.flags & 0x40)
            fd, filename = tempfile.mkstemp(prefix='.' + executable.name + '.', suffix='.icon.tmp', dir=executable.parent)
            temporary = Path(filename)
            with os.fdopen(fd, 'w+b') as output:
                source.seek(0)
                if reuse:
                    shutil.copyfileobj(source, output, 1024 * 1024)
                    output.seek(new.raw)
                    output.write(blob + b'\0' * (new.raw_size - len(blob)))
                    output.seek(new.header + 8)
                    output.write(struct.pack('<I', new.virtual_size))
                else:
                    _copy_bytes(source, output, pe.raw_end)
                    output.write(b'\0' * (new.raw - pe.raw_end))
                    output.write(blob + b'\0' * (new.raw_size - len(blob)))
                    _copy_bytes(source, output, overlay_size)
                    output.seek(new.header)
                    output.write(struct.pack('<8sIIIIIIHHI', new.name.encode().ljust(8, b'\0'),
                                             new.virtual_size, new.rva, new.raw_size, new.raw, 0, 0, 0, 0, new.flags))
                    output.seek(pe.pe + 6)
                    output.write(struct.pack('<H', len(sections)))
                    # Relocate COFF file pointers into the retained overlay.
                    symbol_pointer = struct.unpack('<I', _read(source, pe.pe + 12, 4))[0]
                    if symbol_pointer and symbol_pointer >= pe.raw_end:
                        output.seek(pe.pe + 12)
                        output.write(struct.pack('<I', _u32(symbol_pointer + delta)))
                    for section in pe.sections:
                        for relative in (24, 28):
                            pointer = struct.unpack('<I', _read(source, section.header + relative, 4))[0]
                            if pointer and pointer >= pe.raw_end:
                                output.seek(section.header + relative)
                                output.write(struct.pack('<I', _u32(pointer + delta)))
                for offset, value in ((pe.optional + 8, initialized_size),
                                      (pe.optional + 56, image_size),
                                      (pe.optional + 64, 0)):
                    output.seek(offset)
                    output.write(struct.pack('<I', _u32(value)))
                output.seek(pe.directory_offset + 2 * 8)
                output.write(struct.pack('<II', new.rva, len(blob)))
                if len(pe.directories) > 4:
                    output.seek(pe.directory_offset + 4 * 8)
                    output.write(b'\0' * 8)
                output.flush()
                os.fsync(output.fileno())
            with temporary.open('rb') as check_stream:
                check = _PE(check_stream)
                verification = _verify(check, ico_data, entries)
                _require(not any(check.certificate), 'Authenticode directory was not cleared')
                _require(_non_icons(check.resources()) == non_icons_before, 'Non-icon PE resource changed')
                preserved = []
                for i, original in enumerate(pe.sections):
                    if reuse and i == resource_index:
                        continue
                    after = check.sections[i]
                    _require((after.raw, after.raw_size, after.rva) == (original.raw, original.raw_size, original.rva)
                             and _hash_range(check_stream, after.raw, after.raw_size) == section_hashes[i],
                             'Original PE section changed: ' + original.name)
                    preserved.append(original.name)
                _require(check.size - check.raw_end == overlay_size
                         and _hash_range(check_stream, check.raw_end, overlay_size) == overlay_sha,
                         'PE overlay was not preserved')
                patched_sha = _hash_range(check_stream, 0, check.size)
                patched_size = check.size
            latest = executable.stat()
            _require((latest.st_ino, latest.st_size, latest.st_mtime_ns) ==
                     (before_stat.st_ino, before_stat.st_size, before_stat.st_mtime_ns),
                     'Executable changed during icon embedding')
            os.chmod(temporary, before_stat.st_mode & 0o777)
        os.replace(temporary, executable)
        temporary = None
        return {**verification, 'executable_sha256': patched_sha, 'original_executable_sha256': original_sha,
                'executable_size': patched_size, 'resource_layout': 'existing .rsrc' if reuse else 'new resource section',
                'resource_section': new.name, 'size_of_image': image_size,
                'size_of_initialized_data': initialized_size,
                'non_icon_resources_identical': True, 'non_icon_resources_sha256': non_icons_before,
                'non_resource_sections_identical': True, 'preserved_sections': preserved,
                'overlay_preserved': True, 'overlay_size': overlay_size, 'overlay_sha256': overlay_sha,
                'authenticode_signature_present_before': any(pe.certificate),
                'authenticode_directory_cleared': any(pe.certificate),
                'signature_status': 'unsigned; any original Authenticode directory cleared after resource modification',
                'pe_checksum_cleared': True}
    finally:
        if temporary is not None:
            # The sole deletion target was returned by mkstemp in this directory.
            _require(temporary.parent == executable.parent and temporary != executable,
                     'Invalid temporary cleanup target')
            temporary.unlink(missing_ok=True)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    parser.add_argument('ico', type=Path)
    parser.add_argument('--verify', action='store_true')
    arguments = parser.parse_args()
    result = (verify_icon if arguments.verify else embed_icon)(arguments.executable, arguments.ico)
    print(json.dumps(result, ensure_ascii=False, indent=2))
