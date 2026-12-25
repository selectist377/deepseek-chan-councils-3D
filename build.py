#!/usr/bin/env python3
"""兼容旧的 Python 打包命令，所有 HTML 和 ZIP 都由 build.js 统一生成。"""
from pathlib import Path
import hashlib
import json
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parent
STAMP = (2026, 12, 23, 0, 0, 0)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def invoke(name):
    source = "const b=require('./build.js');process.stdout.write(JSON.stringify(b." + name + "()))"
    return json.loads(subprocess.check_output(["node", "-e", source], cwd=ROOT))


def build_html():
    return Path(invoke("buildHtml"))


def build_source():
    return Path(invoke("buildSource"))


def build_playable():
    return Path(invoke("buildPlayable"))


def source_files():
    return invoke("sourceFiles")


def add_file(archive, name, data):
    """保留旧原生打包器调用的文件接口。"""
    info = zipfile.ZipInfo(name, STAMP)
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = 0o100644 << 16
    archive.writestr(info, data, compresslevel=9)


if __name__ == "__main__":
    subprocess.run(["node", "build.js"], cwd=ROOT, check=True)
