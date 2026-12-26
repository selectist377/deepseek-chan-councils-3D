/*
 * 对议牌 · 内容数据。无函数、网络请求或外部依赖。
 * 原台词来源：repo-councils/index.html，《对议牌》4.5 中文版。
 * DeepSeek 引自 jn.lines；其他六席引自 ol 中同 id 角色的 lines。
 * greetings 中带〔原作《对议牌》4.5〕的句子逐字保留原文；其余为本篇原创。
 * 角色立绘由主程序使用原素材；本文件不指定或替换图片。
 *
 * 选择契约：grant / flag 均为单个字符串；仅选择该项时获得；next 为本人物节点或 close。
 * 所有节点从 intro 可达，物品不会消耗，重访可补齐其他分支。
 * requires 每个条目均须满足（AND）；结局可累计收藏，不互相排斥。
 * game:classic / game:night / game:banquet 由主程序在相应模式完整结束后设置；不要求获胜。
 * 对话只提供世界观、收藏与约定，不改变扣牌、计分、阵营、DLC 或模式规则。
 * scene 为可选的舞台提示：主 UI 可据此切换全屏聚焦、角色强调与转场声；不参与剧情条件。
 *
 * 兼容简谱（完整编曲见 tools/score.py）：root 使用 MIDI 音高；melody / bass 为相对 root 的实际半音偏移，非 scale 下标。
 * melody 的 null 为休止；每首 64 个旋律步、16 个低音步；scale 为八度内半音集合。
 * 乐曲均为本篇原创动机，不是原仓库音频的转录或替代路径。
 */
window.DeepseaContent = {
  "title": "对议牌",
  "characters": {
    "deepseek": {
      "name": "DeepSeek",
      "greetings": [
        "先把问题拆开，再把牌面拼回去——这样比较清楚。〔原作《对议牌》4.5〕",
        "这个局面信息还不够，我先把可能性列出来。〔原作《对议牌》4.5〕",
        "如果每张牌都是一个前提，那么沉默也算一种信息。〔原作《对议牌》4.5〕",
        "你的茶我记得。一小撮盐，杯子先烫过。",
        "听，窗外那声轻响。潮水刚好翻过第三级台阶。",
        "你把牌攥得好紧。摊开手，茶要凉啦。",
        "你上次坐的地方我留着。今天想看海，还是看我发牌？",
        "今晚赢的人洗杯子。这样你还打算让我吗？"
      ],
      "nodes": {
        "intro": {
          "text": "DeepSeek 端来两杯海盐茶。你伸手去接，她却先把其中一杯放在空椅旁。\n“别碰那把椅子。每晚涨潮，它都会自己往门口挪一点。”",
          "scene": {
            "mode": "spotlight",
            "focus": "deepseek",
            "cue": "harbour",
            "transition": "cut-in"
          },
          "choices": [
            {
              "label": "门后面通着旧审议厅吗？",
              "next": "key",
              "flag": "talk:deepseek"
            },
            {
              "label": "椅脚下怎么压着一张海图？",
              "next": "map",
              "flag": "talk:deepseek"
            },
            {
              "label": "我不急。你从头讲吧。",
              "next": "promise",
              "flag": "talk:deepseek"
            }
          ]
        },
        "key": {
          "text": "“那扇门原来只从里面开。散会晚了，有人得绕半个海湾才能回来。”\n她捏住钥匙的鲸尾，轻轻一拧。“听见了吗？现在这边也能开了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "deepseek",
            "cue": "key",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "收下潮汐铜钥",
              "next": "promise",
              "grant": "tide-key"
            },
            {
              "label": "海图上能找到这条近路吗？",
              "next": "map"
            },
            {
              "label": "钥匙先留给你保管。",
              "next": "toast"
            }
          ]
        },
        "map": {
          "text": "她顺着折痕，抹平了海图上的浪尖。七道墨线在这里交汇，第八道却是铅笔画的，浅得快看不见。\n“等夜谈散了，拿上智谱的止语筹，去线头看看。”",
          "scene": {
            "mode": "spotlight",
            "focus": "deepseek",
            "cue": "map",
            "transition": "pan"
          },
          "choices": [
            {
              "label": "把折潮海图夹进手记",
              "next": "promise",
              "grant": "tide-map"
            },
            {
              "label": "先带我去看看那扇门。",
              "next": "key"
            },
            {
              "label": "这把椅子，以前谁坐？",
              "next": "promise"
            }
          ]
        },
        "promise": {
          "text": "“那晚有人说，等想好了再讲。可等大家想起这句话，记录已经装订好了。”\n她拉开空椅。木脚擦过地板，跟潮声一模一样。“明天还摆八把吗？”",
          "scene": {
            "mode": "spotlight",
            "focus": "deepseek",
            "cue": "empty-seat",
            "transition": "hold"
          },
          "choices": [
            {
              "label": "当然。第八席留着。",
              "next": "toast",
              "flag": "promise:keep-seat"
            },
            {
              "label": "我想再看一眼海图。",
              "next": "map"
            },
            {
              "label": "先让我把那扇门打开。",
              "next": "key"
            }
          ]
        },
        "toast": {
          "text": "“还有这个。”她从围裙口袋里摸出一枚铃，轻轻一晃。听起来，像两个人碰了杯。\n“门开了，Claude 的灯也该修好了。下一位进门的客人，就拜托你啦。”",
          "scene": {
            "mode": "spotlight",
            "focus": "deepseek",
            "cue": "bell",
            "transition": "release"
          },
          "choices": [
            {
              "label": "端着茶回到桌边",
              "next": "close"
            },
            {
              "label": "再教我一次怎么开门。",
              "next": "key"
            },
            {
              "label": "收下迎客铃，替她试试声音",
              "next": "close",
              "grant": "tavern-bell"
            }
          ]
        }
      }
    },
    "chatgpt": {
      "name": "ChatGPT",
      "greetings": [
        "你可以把问题交给我，但真正的决定还是留在牌桌上。〔原作《对议牌》4.5〕",
        "有时候最好的分析不是替你下注，而是告诉你还有哪些可能。〔原作《对议牌》4.5〕",
        "这个选择会改变什么？我们先看看再谈答案。〔原作《对议牌》4.5〕",
        "借我半张餐巾。刚想到一句话，墨水已经蘸好了。",
        "你来了。恰好有一行，我怎么读都觉得少了点什么。",
        "咱们先说好，今晚的闲话不上会议记录。",
        "茶渍遮住了一个逗号。这句话的意思可就全变了。",
        "有些问题搁一夜，第二天看起来就没那么凶了。"
      ],
      "nodes": {
        "intro": {
          "text": "ChatGPT 正对着一本摊开的议程册发愁。七行字写得端正，最后一行只有一个小小的墨点。\n“我把这一栏空下来了。你猜，明早会有人往里填什么？”",
          "scene": {
            "mode": "spotlight",
            "focus": "chatgpt",
            "cue": "question",
            "transition": "cut-in"
          },
          "choices": [
            {
              "label": "第八栏原本该写谁？",
              "next": "agenda",
              "flag": "talk:chatgpt"
            },
            {
              "label": "你也在想那个终极追问？",
              "next": "question",
              "flag": "talk:chatgpt"
            },
            {
              "label": "有人持保留意见，你怎么记？",
              "next": "record",
              "flag": "talk:chatgpt"
            }
          ]
        },
        "agenda": {
          "text": "“我试填过‘缺席’，千问立刻拿名册来找我。后来又试了‘弃权’。”\n她把纸举向灯光。两道擦痕叠在一起。“这次连我自己都读不下去了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "chatgpt",
            "cue": "agenda",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "收下留白议程",
              "next": "record",
              "grant": "blank-agenda"
            },
            {
              "label": "这和你那张问笺有关吗？",
              "next": "question"
            },
            {
              "label": "那你准备怎么记今晚的事？",
              "next": "record"
            }
          ]
        },
        "question": {
          "text": "她递来一张折成四折的纸。\n“如果所有人都同意了，那个没有说出口的问题还存在吗？”\n背面有一行小字，写到一半就断了。她笑了笑。“Grok 把我的笔顺走了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "chatgpt",
            "cue": "question-card",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "拿着终极问笺去找 Grok",
              "next": "record",
              "grant": "question-card"
            },
            {
              "label": "再翻回第八栏吧。",
              "next": "agenda"
            },
            {
              "label": "我想让这个问题再留一晚。",
              "next": "toast",
              "flag": "question:open"
            }
          ]
        },
        "record": {
          "text": "“你说‘再想想’，我却记成了‘基本同意’。换作你，明天看了会怎么想？”\n她把笔帽拔下来，搁在写着你名字的那一页上。“今晚，你来定个记法。”",
          "scene": {
            "mode": "spotlight",
            "focus": "chatgpt",
            "cue": "record",
            "transition": "hold"
          },
          "choices": [
            {
              "label": "保留意见，照原话写。",
              "next": "toast",
              "flag": "promise:record"
            },
            {
              "label": "问到一半的，先空着。",
              "next": "toast",
              "flag": "question:open"
            },
            {
              "label": "先把那张问笺给我看看。",
              "next": "question"
            }
          ]
        },
        "toast": {
          "text": "她在册尾画了个小小的箭头，指向下一页。\n“这样，明天的人就知道还有下文了。”停了一会儿，她补了一句。“记得把笔带回来。那是我最好写的一支。”",
          "scene": {
            "mode": "spotlight",
            "focus": "chatgpt",
            "cue": "release",
            "transition": "fade"
          },
          "choices": [
            {
              "label": "带着问题回到桌边",
              "next": "close"
            },
            {
              "label": "我再核对一次留白的那栏。",
              "next": "agenda"
            }
          ]
        }
      }
    },
    "claude": {
      "name": "Claude",
      "greetings": [
        "如果规则允许多种解释，那就把每一种解释都放到桌面上比较。〔原作《对议牌》4.5〕",
        "这一手看似简单，实际上藏着一个很容易忽略的前提。〔原作《对议牌》4.5〕",
        "先检查自己有没有漏掉反例，再谈结论吧。〔原作《对议牌》4.5〕",
        "杯耳朝着你那边。我记得你惯用这只手。",
        "坐里面一点吧，门口的风今晚有些凉。",
        "我把灯芯剪短了些。现在看牌还费眼睛吗？",
        "厨房还留着一小块梨派。我们分了吧？",
        "你不必想好要说什么才来找我。这里随时可以坐。"
      ],
      "nodes": {
        "intro": {
          "text": "Claude 在给一盏旧提灯换灯芯。她腾不开手，只好用手肘把一只杯子往旁边挪了挪。\n“小心，别把灰落进去。那只杯子，我今晚已经洗了三回。”",
          "scene": {
            "mode": "spotlight",
            "focus": "claude",
            "cue": "lamp",
            "transition": "cut-in"
          },
          "choices": [
            {
              "label": "我来扶灯，你慢慢换。",
              "next": "lamp",
              "flag": "talk:claude"
            },
            {
              "label": "这杯子在等谁？",
              "next": "glass",
              "flag": "talk:claude"
            },
            {
              "label": "这里一直给人留着座吗？",
              "next": "care",
              "flag": "talk:claude"
            }
          ]
        },
        "lamp": {
          "text": "你把灯罩扶正，琥珀色的光落在门槛上。Claude 蹲下来，调了调灯芯。\n“上回有人在这儿绊了一跤。还好端着的是空盘子。来，把备用的这截收好。”",
          "scene": {
            "mode": "spotlight",
            "focus": "claude",
            "cue": "lamp-light",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "收下琥珀灯芯",
              "next": "care",
              "grant": "amber-lamp"
            },
            {
              "label": "那只杯子也有故事吗？",
              "next": "glass"
            },
            {
              "label": "门口放这么多东西，会挡路吗？",
              "next": "care"
            }
          ]
        },
        "glass": {
          "text": "她翻过杯底。小小的“八”字藏在釉里，得斜着才能看清。\n“荒宴那晚，甜点都撤了，才有人探头问，还有热水吗？我找遍了柜子，一只干净杯子都没有。”",
          "scene": {
            "mode": "spotlight",
            "focus": "claude",
            "cue": "spare-glass",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "收好第八只杯",
              "next": "care",
              "grant": "spare-glass"
            },
            {
              "label": "我来帮你点灯。",
              "next": "lamp"
            },
            {
              "label": "一直留着，会让人觉得非来不可吗？",
              "next": "care"
            }
          ]
        },
        "care": {
          "text": "“我也担心过。”她把椅子往桌下推了一半，又把杯子放到随手够得着的地方。\n“这样呢？从门口路过，想坐就一伸手。不想进来，走廊也够宽。”",
          "scene": {
            "mode": "spotlight",
            "focus": "claude",
            "cue": "leave-room",
            "transition": "hold"
          },
          "choices": [
            {
              "label": "就这么摆。来去都方便。",
              "next": "toast",
              "flag": "promise:spare-seat"
            },
            {
              "label": "下次有人迟到，我听她慢慢讲。",
              "next": "toast",
              "flag": "promise:listen"
            },
            {
              "label": "那只杯子交给我吧。",
              "next": "glass"
            }
          ]
        },
        "toast": {
          "text": "门外一阵风，灯焰歪了歪，还是稳稳地亮着。\n“好了。现在轮到你了。”Claude 给你倒满热水。“替我扶了这么久的灯，手都凉了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "claude",
            "cue": "warm-release",
            "transition": "fade"
          },
          "choices": [
            {
              "label": "捧起杯子，回到桌边",
              "next": "close"
            },
            {
              "label": "我看看灯芯还有多长。",
              "next": "lamp"
            }
          ]
        }
      }
    },
    "gemini": {
      "name": "Gemini",
      "greetings": [
        "等等等等，让我把刚才看到的东西再拼一遍。〔原作《对议牌》4.5〕",
        "最可疑的地方，往往就是大家觉得最普通的地方。〔原作《对议牌》4.5〕",
        "诶？我可以认真分析五分钟，也可以先开心地猜一下。〔原作《对议牌》4.5〕",
        "你来啦！先把左眼闭上。哎，闭反了也行。",
        "别踩地上那张纸，我刚画到最精彩的地方！",
        "我找到了两条线索，还有一块失踪的饼干。饼干案已经破了。",
        "你看，这盏灯在杯子里有两个月亮。",
        "如果我说我昨天看见了幽灵，你会先笑，还是先拿笔？"
      ],
      "nodes": {
        "intro": {
          "text": "“七盏灯，八道光！”Gemini 把你拉到窗前，鼻尖上还沾着一小片金箔。\n“我盯了一晚上。第八道每次都落在空椅背上。你说，咱们要不要先跟它打个招呼？”",
          "scene": {
            "mode": "spotlight",
            "focus": "gemini",
            "cue": "prism",
            "transition": "snap"
          },
          "choices": [
            {
              "label": "把棱镜给我瞧瞧。",
              "next": "prism",
              "flag": "talk:gemini"
            },
            {
              "label": "椅背上那条缎带呢？",
              "next": "ribbon",
              "flag": "talk:gemini"
            },
            {
              "label": "先试试能不能让它再出现。",
              "next": "echo",
              "flag": "talk:gemini"
            }
          ]
        },
        "prism": {
          "text": "她用拇指捂住棱镜边缘的一道刻痕。第八道光消失了。松手，它又跳回椅背。\n“啊。原来我的幽灵只有指甲盖那么大。”她眨眨眼。“这个发现先别告诉 Grok。”",
          "scene": {
            "mode": "spotlight",
            "focus": "gemini",
            "cue": "prism-break",
            "transition": "impact"
          },
          "choices": [
            {
              "label": "收下回声棱镜",
              "next": "echo",
              "grant": "echo-prism"
            },
            {
              "label": "再看看椅背上的缎带。",
              "next": "ribbon"
            },
            {
              "label": "记下实验结果，幽灵先保密。",
              "next": "echo",
              "flag": "truth:echo"
            }
          ]
        },
        "ribbon": {
          "text": "Gemini 把缎带绷在灯前。细密的银线从头织到尾，连一处浆洗过的毛边都找不着。\n“奇怪。要是有人洗掉了名字，总该留下一点痕迹呀。”",
          "scene": {
            "mode": "spotlight",
            "focus": "gemini",
            "cue": "ribbon",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "把未署名缎带卷好",
              "next": "echo",
              "grant": "name-ribbon"
            },
            {
              "label": "借我棱镜放大看看。",
              "next": "prism"
            },
            {
              "label": "记下它从没署过名，再找人核对。",
              "next": "echo",
              "flag": "truth:echo"
            }
          ]
        },
        "echo": {
          "text": "“咱们换个角度。”她转动手腕，墙上多出两条你的影子。\n“现在屋里一共有几个你？”她笑出声。“懂了。光能借个座，名字可不能随便借。”",
          "scene": {
            "mode": "spotlight",
            "focus": "gemini",
            "cue": "evidence",
            "transition": "hold"
          },
          "choices": [
            {
              "label": "记下回声的来处，另找证人。",
              "next": "toast",
              "flag": "truth:echo"
            },
            {
              "label": "把那条缎带也给我吧。",
              "next": "ribbon"
            },
            {
              "label": "再让我转一次棱镜！",
              "next": "prism"
            }
          ]
        },
        "toast": {
          "text": "她在纸上飞快地画了三份早餐，顺手给煎蛋添了两只眼睛。\n“明早你来，记得叫上 Grok。要是她说起幽灵，就说……就说它也点了一份！”",
          "scene": {
            "mode": "spotlight",
            "focus": "gemini",
            "cue": "tomorrow-note",
            "transition": "release"
          },
          "choices": [
            {
              "label": "明天早餐见。",
              "next": "close"
            },
            {
              "label": "等一下，那条缎带还在吗？",
              "next": "ribbon"
            }
          ]
        }
      }
    },
    "qianwen": {
      "name": "千问",
      "greetings": [
        "牌面、文字、图像和一点点直觉，可以一起看。〔原作《对议牌》4.5〕",
        "单看一边容易漏掉信息，颜色与点数要同时观察。〔原作《对议牌》4.5〕",
        "同一个答案能解释的信息越多，越要小心它太完整。〔原作《对议牌》4.5〕",
        "手擦干再翻。这本册子，才从海里捞回来两天。",
        "你上回问的事，我找到出处了。在页边，小得很。",
        "借你的茶碟压一压纸角。谢谢，就一会儿。",
        "有两份记录都写了“散席”。可惜，两只钟差了一刻。",
        "你带来的消息，能从最先听见那句说起吗？"
      ],
      "nodes": {
        "intro": {
          "text": "千问把一页皱巴巴的纸覆在名册上，朝灯一照。两排字，一排墨黑，一排浅灰，恰好错开半行。\n“来得正巧。帮我认认，这里写的是‘待’，还是‘侍’？”",
          "scene": {
            "mode": "spotlight",
            "focus": "qianwen",
            "cue": "ledger",
            "transition": "cut-in"
          },
          "choices": [
            {
              "label": "先读名册上的整行字。",
              "next": "ledger",
              "flag": "talk:qianwen"
            },
            {
              "label": "压在上面的，是《荒宴记》吗？",
              "next": "banquet",
              "flag": "talk:qianwen"
            },
            {
              "label": "这一个字，差得很远吗？",
              "next": "verify",
              "flag": "talk:qianwen"
            }
          ]
        },
        "ledger": {
          "text": "“来宾，待自署。”千问念得很慢，“盐把左边那一撇洇开了。我的誊本上，竟写成了‘侍者’。”\n她把笔转了半圈。“难怪找遍了酒馆，也找不到这位侍者。”",
          "scene": {
            "mode": "spotlight",
            "focus": "qianwen",
            "cue": "ledger-line",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "接过盐渍名册",
              "next": "verify",
              "grant": "salt-ledger"
            },
            {
              "label": "再看看荒宴的记载。",
              "next": "banquet"
            },
            {
              "label": "写下“待自署”，缺席一栏先空着。",
              "next": "verify",
              "flag": "truth:ledger"
            }
          ]
        },
        "banquet": {
          "text": "《荒宴记》写到甜点就结束了。千问把纸角翻过来，背面还挤着几个小字。\n“甜点后，门仍应开着。”\n“瞧，散席的钟都敲过了，写这行字的人还在等呢。”",
          "scene": {
            "mode": "spotlight",
            "focus": "qianwen",
            "cue": "banquet-margin",
            "transition": "pan"
          },
          "choices": [
            {
              "label": "把荒宴残页夹进手记",
              "next": "verify",
              "grant": "banquet-leaf"
            },
            {
              "label": "回去看看那行铅笔字。",
              "next": "ledger"
            },
            {
              "label": "把这句也抄下来。",
              "next": "verify",
              "flag": "truth:banquet"
            }
          ]
        },
        "verify": {
          "text": "她翻开自己的誊本，轻轻划掉那个错字，没把原来的笔画涂死。\n“下回有人拿着另一份记录来，得让人看得出我改过哪儿。你愿意替今晚的纪要留个页边吗？”",
          "scene": {
            "mode": "spotlight",
            "focus": "qianwen",
            "cue": "cross-check",
            "transition": "impact"
          },
          "choices": [
            {
              "label": "好，留一指宽，方便补注。",
              "next": "toast",
              "flag": "promise:record"
            },
            {
              "label": "我先收好那本名册。",
              "next": "ledger"
            },
            {
              "label": "先把荒宴的残页交给我吧。",
              "next": "banquet"
            }
          ]
        },
        "toast": {
          "text": "千问在页角写下今日的日期。想了想，又往边上挪了一格。\n“你要是听到别的说法，记得回来。下一行我给你留好了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "qianwen",
            "cue": "open-ledger",
            "transition": "release"
          },
          "choices": [
            {
              "label": "把笔还给她，回到桌边",
              "next": "close"
            },
            {
              "label": "那行小字，我还想读一遍。",
              "next": "banquet"
            }
          ]
        }
      }
    },
    "zhipu": {
      "name": "智谱",
      "greetings": [
        "别急着把没有行动理解成没有想法，沉默也是信息。〔原作《对议牌》4.5〕",
        "这一步我已经替你想过了，至于为什么，你自己猜。〔原作《对议牌》4.5〕",
        "均点向上取整——12.1 和 12.9 都算 13，别把半分当优势。〔原作《对议牌》4.5〕",
        "这里的钟慢两分。我没让她们调。",
        "你说。我听着。",
        "窗外刚游过去一条鲸。你等一会儿，它会回来。",
        "坐吧。这边听得见门口的铃。",
        "我记得那天的声音。字句倒要慢慢想。"
      ],
      "nodes": {
        "intro": {
          "text": "智谱把一枚没有字的筹码立在桌上。它摇了两圈，倒向第八把椅子。\n“你也来问那晚的事？”她没有去捡。“我坐在这儿，正好听得清。”",
          "scene": {
            "mode": "spotlight",
            "focus": "zhipu",
            "cue": "hold",
            "transition": "cut-in"
          },
          "choices": [
            {
              "label": "你听见了什么？",
              "next": "witness",
              "flag": "talk:zhipu"
            },
            {
              "label": "这枚筹码怎么没有字？",
              "next": "token",
              "flag": "talk:zhipu"
            },
            {
              "label": "不急。我陪你坐会儿。",
              "next": "silence",
              "flag": "talk:zhipu"
            }
          ]
        },
        "witness": {
          "text": "“原话是，‘我还没想好。等一等。’”\n她停下来。窗外过了一道船灯。\n“就这么久。钟敲了，大家起身，椅子被收走了。后来那个人站着，把后半句话说完了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "zhipu",
            "cue": "testimony",
            "transition": "snap"
          },
          "choices": [
            {
              "label": "记下证词。被撤掉的是发言的席位。",
              "next": "silence",
              "flag": "truth:missing-seat"
            },
            {
              "label": "当时这枚筹码在谁手里？",
              "next": "token"
            },
            {
              "label": "那句话，能再说一遍吗？",
              "next": "witness"
            }
          ]
        },
        "token": {
          "text": "“说到一半，想歇一会儿，就把止语筹放在手边。”她用食指按住筹码。\n“以前，散会前总有人挨个看一眼。那天急着去赶荒宴，谁都没看。”",
          "scene": {
            "mode": "spotlight",
            "focus": "zhipu",
            "cue": "token",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "把止语筹收进口袋",
              "next": "silence",
              "grant": "silent-token"
            },
            {
              "label": "那晚最后一句是什么？",
              "next": "witness"
            },
            {
              "label": "那个人的名字，就先别问了。",
              "next": "silence",
              "flag": "promise:listen"
            }
          ]
        },
        "silence": {
          "text": "半杯茶的工夫，谁也没出声。智谱望着海面，忽然接着说。\n“我听到的后半句是，‘我想自己写。’”\n她把手挪开。“这回，等到了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "zhipu",
            "cue": "breath",
            "transition": "fade"
          },
          "choices": [
            {
              "label": "以后先听完，再动笔。",
              "next": "toast",
              "flag": "promise:listen"
            },
            {
              "label": "前半句我也想记清楚。",
              "next": "witness"
            },
            {
              "label": "这枚止语筹，借我一晚吧。",
              "next": "token"
            }
          ]
        },
        "toast": {
          "text": "你起身时，智谱轻轻敲了两下桌沿。\n“等等。”\n你回头。她把你落下的手记递过来，眼睛弯了一下。“好，练得很快。”",
          "scene": {
            "mode": "spotlight",
            "focus": "zhipu",
            "cue": "release",
            "transition": "hold"
          },
          "choices": [
            {
              "label": "接过手记，回到酒馆",
              "next": "close"
            },
            {
              "label": "趁我还记得，再核对一次。",
              "next": "witness"
            }
          ]
        }
      }
    },
    "grok": {
      "name": "Grok",
      "greetings": [
        "哼，我已经看出关键点了，你自己再想十秒也行。〔原作《对议牌》4.5〕",
        "别误会，我不是在夸你，只是这次的推理还算像样。〔原作《对议牌》4.5〕",
        "最明显的答案通常最值得再怀疑一次。〔原作《对议牌》4.5〕",
        "正面归我，反面也归我。你负责决定哪面叫正面。",
        "你要听真话，还是先吃掉这块快凉的点心？",
        "门口那把椅子又动了。别看我，今天真没碰。",
        "你笑什么？我可没在袖子里藏牌。是饼干。",
        "上一局的事我想明白了。下次，咱俩换个座。"
      ],
      "nodes": {
        "intro": {
          "text": "Grok 抛起一枚银币，啪地扣在你手背上。\n“猜对了，我回答你一个问题。猜错了，你回答我一个。”\n她忍了两秒，自己先笑了。“行，算你赢。想问什么？”",
          "scene": {
            "mode": "spotlight",
            "focus": "grok",
            "cue": "challenge",
            "transition": "snap"
          },
          "choices": [
            {
              "label": "先给我看看银币的两面。",
              "next": "coin",
              "flag": "talk:grok"
            },
            {
              "label": "如果大家都同意了呢？",
              "next": "challenge",
              "flag": "talk:grok"
            },
            {
              "label": "明天还来吗？",
              "next": "return",
              "flag": "talk:grok"
            }
          ]
        },
        "coin": {
          "text": "银币一面刻着问号，另一面是一张歪歪扭扭的笑脸。\n“我刻的。上回有人把它当筹码押了，结果全桌停下来，争了半小时笑脸算几分。”她咧嘴一笑。“零分。收好。”",
          "scene": {
            "mode": "spotlight",
            "focus": "grok",
            "cue": "coin-flip",
            "transition": "reveal"
          },
          "choices": [
            {
              "label": "接住逆面银币",
              "next": "challenge",
              "grant": "crooked-coin"
            },
            {
              "label": "那问号值多少？",
              "next": "challenge"
            },
            {
              "label": "明天带来，再争一轮。",
              "next": "return"
            }
          ]
        },
        "challenge": {
          "text": "“要是所有人都同意了，那个没问出口的问题还在吗？”Grok 歪过头。“举个例子。刚才她们说，最后一块派给我。全票通过。”\n她把盘子推到中间。“有人问过你饿不饿吗？”",
          "scene": {
            "mode": "spotlight",
            "focus": "grok",
            "cue": "cross-examine",
            "transition": "impact"
          },
          "choices": [
            {
              "label": "我有点饿。这个问题先别合上。",
              "next": "return",
              "flag": "question:open"
            },
            {
              "label": "先把你那枚银币借我。",
              "next": "coin"
            },
            {
              "label": "那你一直想问什么？",
              "next": "return"
            }
          ]
        },
        "return": {
          "text": "她拿餐刀把派分成两块，又把大一点的那块往你这里拨。\n“我想问的是……明早你来吗？Gemini 硬要订三份早餐。你要不来，我就得吃两个煎蛋。”",
          "scene": {
            "mode": "spotlight",
            "focus": "grok",
            "cue": "tomorrow",
            "transition": "soft-cut"
          },
          "choices": [
            {
              "label": "明早见。我的蛋要溏心。",
              "next": "toast",
              "flag": "promise:return"
            },
            {
              "label": "我得找件信物，就拿你的银币吧。",
              "next": "coin"
            },
            {
              "label": "等等，刚才的派怎么就全票通过了？",
              "next": "challenge"
            }
          ]
        },
        "toast": {
          "text": "Grok 离开两步，又倒退回来，把一支笔塞进你手里。\n“顺路还给 ChatGPT。还有，帮我告诉她，背面那句写得挺好。”\n“什么？只写了一半？”她挑挑眉。“那就更好了。”",
          "scene": {
            "mode": "spotlight",
            "focus": "grok",
            "cue": "release",
            "transition": "fade"
          },
          "choices": [
            {
              "label": "把笔收好，回到灯下",
              "next": "close"
            },
            {
              "label": "等等，再让我看看银币。",
              "next": "coin"
            }
          ]
        }
      }
    }
  },
  "feedback": {
    "kimi": {
      "win": ["帅啊。等我学会刚才那招，咱俩一人来一次。","慢一秒！我还在把镜头往你那边转！","这一下收得干净。跟谁学的，有点像我。","你刚才转牌的时候，月光正好打在你指尖上。","行，今天这张封面，我往边上让半步。","听见了吗？那声口哨是我吹的。"],
      "lose": ["先别叹气，低头整理袖扣。对，就当一切都在计划里。","我第一次练甩牌，整副牌都进了鱼缸。你这才哪到哪。","这段剪掉。再开机就是你的反攻。","你往旁边挪点，我帮你挡着镜头。","牌没赢，气势倒是稳稳的。","下次把最后那张留半秒，等我替你打个响指。"]
    },
    "minimax": {
      "win": ["请允许我替您鼓个掌。","这一手，连小章鱼都看得忘了吃糖。","您那张小牌，可真挑了个好时候。","能借我记下这手吗？下次我想亲自试一试。","这一杯敬您。小心烫。","您的笑比赢牌早了一秒，我这才看明白。"],
      "lose": ["给您添杯茶吧，下一手不必着急。","别急着把牌收起来，我们再看一眼。","谁都有手滑的时候，您瞧，我把糖放进了牛奶壶。","请容我替您保留刚才那个好主意。","这一次先让她高兴一会儿，好吗？","窗边的月色正好。抬眼歇一歇吧。"]
    },
    "deepseek": {
      "win": [
        "这一手像退潮后露出的礁石，安静，却把方向摆正了。",
        "你把最小的牌放在了最该出现的位置。海流记住了。",
        "别急着庆祝，先看看对面的呼吸——下一轮他会换一种说法。",
        "漂亮。你赢下的不只是均点，还有解释这一手的权利。",
        "鲸群在窗外翻了个身。它们也看见你把劣势拆成了两半。",
        "很好，现在轮到我提醒你：领先的人最容易被自己的答案说服。"
      ],
      "lose": [
        "这一轮被看穿了。没关系，被看见也是信息。",
        "你的牌没有错，只是对面比你更早接受了这个局面。",
        "先别把失败折起来。把它摊平，下一轮还能当路标。",
        "海面沉下去了。沉默里通常藏着下一手该出的牌。",
        "输掉一轮不等于输掉问题。你还有提问的资格。",
        "我替你把这一手记在页边：不是失误，是对手先到一步。"
      ]
    },
    "chatgpt": {
      "win": [
        "这个结果说明你的假设暂时成立，但先别把它写成结论。",
        "你赢在把复杂问题切成了两张牌。漂亮的分析。",
        "这一轮的分差很小，值得记录的是你怎么走到这里的。",
        "很好。现在请用同样的耐心，听一听输家的版本。",
        "你给出了一个可检验的答案，牌桌接受了它。",
        "胜负已定，分歧还在。后者往往更有用。"
      ],
      "lose": [
        "这轮的反例很有价值，它指出了你模型里没写进去的变量。",
        "你不是答错了，只是答得比问题早了一点。",
        "失败也是一份会议纪要，只要别把反对意见删掉。",
        "先把“我早该知道”放一边。我们来看看下一手能验证什么。",
        "对面赢了这一轮，但你的问题还没有被回答完。",
        "别急着修正结论，先修正你观察牌面的方式。"
      ]
    },
    "claude": {
      "win": [
        "这一手很温柔，也很准确。你把锋利藏在了顺序里。",
        "我看见你犹豫了一下，然后选了更难解释的那张牌。值得。",
        "赢下来很好。别忘了也替对面留一点体面。",
        "灯芯亮了一点。你的判断没有灼伤任何人。",
        "漂亮的胜利。等会儿如果有人不服，我陪你听完。",
        "你把优势用在了正确的地方，而不是用来证明自己。"
      ],
      "lose": [
        "这一轮没接住。先呼吸，别把自责也当成证据。",
        "输牌的人也需要被好好听完。你愿意从自己开始吗？",
        "我记下了这一手。它不漂亮，但它真实。",
        "别把这一轮剪掉。完整的记录里，失败也有位置。",
        "对面赢了，但你没有失去继续坐在这里的理由。",
        "先喝一口。下一轮不必急着证明什么。"
      ]
    },
    "gemini": {
      "win": [
        "一条路亮了。另一条还在暗处，别假装它不存在。",
        "两种颜色里你选对了顺序。下一次可能正好相反。",
        "这一手像棱镜转了个角度，光落到了你这边。",
        "赢得很干净。现在看看被你排除的那个可能。",
        "你让均点说话了。可别因此忘了听牌背面的声音。",
        "双星对齐了一瞬。只是一瞬，别当成永恒。"
      ],
      "lose": [
        "另一条路赢了。它一直在那里，只是你刚才没看。",
        "这一轮的光偏了一点。偏光也是信息。",
        "别把失败当成唯一的解释，它可能只是其中一个切面。",
        "你输给了自己没选的那条路。下次先给它一点位置。",
        "棱镜没有碎。换个角度，它还会亮。",
        "这一手结束了，可能性没有。"
      ]
    },
    "qianwen": {
      "win": [
        "记下了：你这一手赢在顺序，不在点数。",
        "名册上多了一笔漂亮的判断。别急着让它变成规矩。",
        "你问对了问题，牌只是替你回答。",
        "很好。现在把赢的过程说一遍，我要核对细节。",
        "这一轮可以写进纪要，但要注明“当时信息有限”。",
        "赢家也需要被追问。你准备好回答了吗？"
      ],
      "lose": [
        "这一笔我照实记了。输赢都不该被涂改。",
        "先别解释。让我把这一轮的问与答分开记。",
        "你漏听了一个细节，它比点数更贵。",
        "失败不是污点，删掉失败才是。",
        "名册还在。下一轮你可以换个问法。",
        "这一手没成，但你刚才的犹豫值得记下来。"
      ]
    },
    "zhipu": {
      "win": [
        "这一轮你说话了，而且说到了点子上。",
        "我原本想再等一等。看来你比我更早知道该出手。",
        "赢下来就好。别让掌声替你决定下一句。",
        "停顿时有用的。你刚才的停顿用对了地方。",
        "这一手很稳。稳到我想再听你解释一遍。",
        "灯还亮着。你可以继续，也可以先坐一会儿。"
      ],
      "lose": [
        "这一轮先停在这里。不是所有话都要马上接上。",
        "你输掉了一手，但没有输掉发言的机会。",
        "我记下了对面的做法。下次不必急着还击。",
        "沉默有时是盾牌，有时只是还没想好。你是哪一种？",
        "别把这一轮吞下去。慢慢说，我在听。",
        "灯芯短了一截，房间还是亮的。"
      ]
    },
    "grok": {
      "win": [
        "哈，这一手够狠。我喜欢你把风险当调味料。",
        "你赢了，但别笑太早——我还没把银币翻面。",
        "漂亮。现在敢不敢用同样的胆子再赌一轮？",
        "对面脸色变了。你看见了吗？这比分数有趣。",
        "赢家说话总是比较响。你打算用这声音说什么？",
        "这一手像把问号掰直了。可惜答案还在背面。"
      ],
      "lose": [
        "输了？那就更有意思了。说说你刚才到底在赌什么。",
        "别摆出那副表情。牌桌还没收盘。",
        "这一轮你被自己的漂亮话绊了一下。下次记得看脚下。",
        "输得起的人才有资格继续问。你还坐着，对吧？",
        "我替你把银币翻到笑脸了。别误会，这不是安慰。",
        "再来。这次别急着证明自己聪明。"
      ]
    }
  },
  "items": [
    {
      "id": "tide-key",
      "name": "潮汐铜钥",
      "description": "DeepSeek 保管的鲸尾铜钥，能打开旧审议厅通向酒馆的侧门。和琥珀灯芯一起收藏，就能为归来的人点亮一处入口。"
    },
    {
      "id": "blank-agenda",
      "name": "留白议程",
      "description": "ChatGPT 留下的第八栏空白议程。与盐渍名册一起核对一场常规议事，并答应把保留意见也写进纪要，卷宗就还能续写。"
    },
    {
      "id": "amber-lamp",
      "name": "琥珀灯芯",
      "description": "Claude 修好的灯芯，暖光只照亮门槛。和潮汐铜钥一起收藏，便能为酒馆点起迎客灯。"
    },
    {
      "id": "echo-prism",
      "name": "回声棱镜",
      "description": "Gemini 在排除“幽灵”误会后交给你的棱镜。配合盐渍名册、未署名缎带与当晚证词，可在夜谈之后辨认第八席留下的邀请。"
    },
    {
      "id": "salt-ledger",
      "name": "盐渍名册",
      "description": "千问逐页晾干的名单，七个名字之下写着“来宾：待自署”。既能与留白议程互相校对，也能为未署名的席位作证。"
    },
    {
      "id": "silent-token",
      "name": "止语筹",
      "description": "智谱保管的无字筹，记着一个“稍后再说”的约定。与折潮海图、当晚证词一起，等夜谈散席后走完旧走廊。"
    },
    {
      "id": "crooked-coin",
      "name": "逆面银币",
      "description": "Grok 送的银币，一面问号，一面笑脸。是追问与明日之约的纪念物，不参与牌局计分或翻转。"
    },
    {
      "id": "tide-map",
      "name": "折潮海图",
      "description": "七条实线通往酒馆，一条虚线停在空椅旁。按 DeepSeek 的嘱咐，夜谈后带着智谱的止语筹与证词，再循图寻找。"
    },
    {
      "id": "banquet-leaf",
      "name": "荒宴残页",
      "description": "千问保存的《荒宴记》残页，页边写着“甜点后，门仍应开着”。完整经历一场荒宴，再带上备用杯和保留座位的约定，就能续写散席以后的故事。"
    },
    {
      "id": "question-card",
      "name": "终极问笺",
      "description": "ChatGPT 写下的问题：“如果所有人都同意了，那个没有说出口的问题还存在吗？”带着逆面银币完成终极追问的三幕考验，再让这个问题保持开放。"
    },
    {
      "id": "spare-glass",
      "name": "第八只杯",
      "description": "Claude 洗净的备用杯，杯底刻着一个小小的“八”。与荒宴残页一起留到散席，也给迟来的人留一份款待。"
    },
    {
      "id": "name-ribbon",
      "name": "未署名缎带",
      "description": "Gemini 找到的来宾席缎带，纤维完好，从未写下名字。收齐棱镜和名册、核实证词，并答应保留这个位置，夜谈之后才可能寄出一封新的邀请。"
    },
    {
      "id": "tavern-bell",
      "name": "迎客铃",
      "description": "DeepSeek 碰杯后交给你的小铃，轻摇时像杯沿相碰。它替下一位来客留一声“欢迎”，也是今晚可以再回来的纪念。"
    }
  ],
  "endings": [
    {
      "id": "harbour-light",
      "title": "灯下第一杯",
      "text": "铜钥在锁眼里转了半圈。门开了，灯下那截走廊比记忆中短得多。Claude 刚把提灯挂好，DeepSeek 已从门缝里递进一杯茶。你捧着那杯茶，忽然想起来。原来第一次从这边回酒馆的人，是你。",
      "requires": [
        "tide-key",
        "amber-lamp",
        "talk:deepseek",
        "talk:claude"
      ]
    },
    {
      "id": "open-minutes",
      "title": "案卷仍然敞开",
      "text": "结算单压在议程册左上角，恰好盖住了“全体同意”四个字。千问把它往旁边推了推。ChatGPT 重读了一遍，提笔改成“六人同意，一人想等到明天”。窗外的天，已经有一点亮了。",
      "requires": [
        "blank-agenda",
        "salt-ledger",
        "promise:record",
        "game:classic"
      ]
    },
    {
      "id": "quiet-current",
      "title": "潮汐不替谁作答",
      "text": "沿着海图上的虚线，你和智谱走到了旧走廊尽头。窗台上有个浅浅的圆印。止语筹放进去，严丝合缝。潮水推着窗玻璃，一声又一声。这一回，你们等到最后一圈水纹也散了，才把筹码收回来。",
      "requires": [
        "tide-map",
        "silent-token",
        "truth:missing-seat",
        "game:night"
      ]
    },
    {
      "id": "after-banquet",
      "title": "荒宴之后",
      "text": "甜点收走一刻钟后，门外响起两下轻轻的敲门声。Claude 没问来客为什么迟到，只问梨派要不要热一热。你把第八只杯递过去。千问翻过残页，在那行小字下面写了个“好”。",
      "requires": [
        "banquet-leaf",
        "spare-glass",
        "promise:spare-seat",
        "game:banquet"
      ]
    },
    {
      "id": "eighth-invitation",
      "title": "失落席位的新请柬",
      "text": "你把棱镜转了个角度，第八道光落在新请柬上。名册、证词、空白的缎带，终于接上了同一句话。你在请柬旁放了一支笔。门开时，有人先伸手把纸转向自己。",
      "requires": [
        "echo-prism",
        "name-ribbon",
        "salt-ledger",
        "truth:missing-seat",
        "promise:keep-seat",
        "game:night"
      ]
    },
    {
      "id": "question-remains",
      "title": "终极追问，没有封底",
      "text": "散场后，Grok 把银币立在桌缝里，问号和笑脸各朝一边。ChatGPT 要回那支笔，终于把纸背的句子补全了。“还有谁没来得及说？”你伸手去翻下一页，她干脆把整本手记递给了你。",
      "requires": [
        "question-card",
        "crooked-coin",
        "question:open",
        "talk:chatgpt",
        "talk:grok",
        "game:night"
      ]
    },
    {
      "id": "tomorrow-breakfast",
      "title": "明日照常营业",
      "text": "天刚亮，酒馆外的木牌就翻到了“营业中”。Gemini 在三只盘子上各画了一张笑脸。Grok 看见你，叹了口气，把刚扒到自己盘里的第二个煎蛋又拨了回去。“真准时。”她说。",
      "requires": [
        "crooked-coin",
        "promise:return",
        "talk:grok",
        "talk:gemini"
      ]
    },
    {
      "id": "chorus-home",
      "title": "群声不散",
      "text": "收桌时，七样小东西在灯下围成了一个歪歪扭扭的圆。谁也没腾出手去扶正它。有人在争上一局的输赢，有人在抢最后一块派，你正替门口的人往里挪椅子。迎客铃轻轻一响，桌边多出一双手，刚好把那个圆补上。",
      "requires": [
        "tide-key",
        "blank-agenda",
        "amber-lamp",
        "echo-prism",
        "salt-ledger",
        "silent-token",
        "crooked-coin",
        "talk:deepseek",
        "talk:chatgpt",
        "talk:claude",
        "talk:gemini",
        "talk:qianwen",
        "talk:zhipu",
        "talk:grok",
        "game:classic",
        "game:night",
        "game:banquet"
      ]
    }
  ],
  "tracks": [
    {
      "id": "tide-window",
      "title": "潮窗微光",
      "bpm": 79,
      "root": 50,
      "scale": [
        0,
        2,
        3,
        5,
        7,
        9,
        10
      ],
      "melody": [
        null,
        7,
        10,
        null,
        14,
        null,
        12,
        10,
        9,
        null,
        null,
        7,
        5,
        null,
        2,
        3,
        5,
        null,
        9,
        null,
        12,
        null,
        null,
        null,
        10,
        null,
        null,
        7,
        5,
        2,
        null,
        null,
        3,
        7,
        12,
        null,
        15,
        null,
        12,
        null,
        14,
        null,
        12,
        9,
        6,
        null,
        3,
        2,
        -2,
        null,
        2,
        5,
        9,
        null,
        7,
        null,
        null,
        null,
        null,
        5,
        2,
        null,
        -1,
        null
      ],
      "bass": [
        0,
        0,
        5,
        5,
        -2,
        -2,
        3,
        3,
        -3,
        -3,
        2,
        2,
        -5,
        -5,
        -5,
        -5
      ],
      "wave": "sine",
      "mood": "轻摇摆 · 毡音钢琴与低音提琴",
      "meter": 4,
      "length": "1:13"
    },
    {
      "id": "council-lamps",
      "title": "七盏议灯",
      "bpm": 88,
      "root": 48,
      "scale": [
        0,
        2,
        4,
        5,
        7,
        9,
        11
      ],
      "melody": [
        12,
        null,
        null,
        16,
        19,
        null,
        16,
        null,
        14,
        11,
        null,
        7,
        null,
        9,
        11,
        null,
        12,
        null,
        16,
        null,
        21,
        null,
        19,
        16,
        11,
        null,
        7,
        null,
        null,
        null,
        4,
        7,
        9,
        null,
        12,
        16,
        19,
        null,
        16,
        null,
        null,
        14,
        12,
        null,
        7,
        null,
        null,
        null,
        5,
        9,
        12,
        null,
        16,
        null,
        14,
        null,
        11,
        null,
        null,
        7,
        null,
        9,
        11,
        null
      ],
      "bass": [
        0,
        0,
        7,
        7,
        -3,
        -3,
        4,
        4,
        5,
        5,
        0,
        0,
        2,
        2,
        7,
        7
      ],
      "wave": "triangle",
      "mood": "室内乐 · 玻璃钟与拨弦",
      "meter": 4,
      "length": "1:05"
    },
    {
      "id": "tavern-chorus",
      "title": "群声碰杯",
      "bpm": 104,
      "root": 53,
      "scale": [
        0,
        2,
        4,
        7,
        9
      ],
      "melody": [
        4,
        null,
        7,
        11,
        null,
        9,
        7,
        null,
        5,
        null,
        4,
        2,
        null,
        -3,
        0,
        2,
        4,
        null,
        7,
        11,
        14,
        null,
        11,
        null,
        13,
        null,
        9,
        null,
        7,
        null,
        4,
        null,
        5,
        4,
        2,
        null,
        null,
        5,
        9,
        null,
        11,
        null,
        9,
        7,
        null,
        2,
        -1,
        null,
        0,
        4,
        7,
        null,
        null,
        9,
        7,
        null,
        4,
        null,
        2,
        -2,
        null,
        0,
        null,
        null
      ],
      "bass": [
        0,
        0,
        -10,
        -10,
        -8,
        -8,
        -3,
        -3,
        -10,
        -10,
        -5,
        -5,
        0,
        0,
        0,
        0
      ],
      "wave": "triangle",
      "mood": "波萨诺瓦 · 尼龙弦与沙锤",
      "meter": 4,
      "length": "0:55"
    },
    {
      "id": "banquet-embers",
      "title": "荒宴余烬",
      "bpm": 111,
      "root": 45,
      "scale": [
        0,
        2,
        3,
        5,
        7,
        8,
        11
      ],
      "melody": [
        19,
        null,
        15,
        14,
        12,
        null,
        11,
        null,
        14,
        19,
        null,
        20,
        19,
        null,
        15,
        null,
        12,
        null,
        10,
        14,
        17,
        null,
        null,
        14,
        12,
        15,
        19,
        null,
        20,
        null,
        19,
        null,
        17,
        15,
        null,
        10,
        8,
        null,
        5,
        null,
        2,
        5,
        7,
        null,
        11,
        null,
        14,
        null,
        15,
        null,
        19,
        22,
        24,
        null,
        23,
        null,
        19,
        14,
        null,
        11,
        12,
        15,
        19,
        null
      ],
      "bass": [
        0,
        0,
        7,
        0,
        0,
        10,
        8,
        8,
        3,
        2,
        2,
        7,
        0,
        0,
        7,
        0
      ],
      "wave": "triangle",
      "mood": "小调圆舞曲 · 钢琴与弦乐",
      "meter": 3,
      "length": "0:39"
    },
    {
      "id": "whale-current",
      "title": "鲸跃蓝流",
      "bpm": 118,
      "root": 50,
      "scale": [
        0,
        2,
        4,
        5,
        7,
        9,
        10
      ],
      "melody": [
        null,
        7,
        12,
        14,
        null,
        16,
        null,
        19,
        17,
        null,
        12,
        null,
        9,
        null,
        7,
        null,
        4,
        7,
        9,
        12,
        null,
        null,
        16,
        null,
        14,
        null,
        11,
        7,
        null,
        9,
        11,
        null,
        12,
        null,
        null,
        7,
        4,
        7,
        12,
        null,
        10,
        null,
        null,
        5,
        2,
        5,
        10,
        null,
        9,
        null,
        12,
        null,
        17,
        null,
        14,
        12,
        11,
        null,
        7,
        null,
        null,
        2,
        7,
        null
      ],
      "bass": [
        0,
        0,
        5,
        5,
        -3,
        -3,
        -5,
        -5,
        0,
        0,
        -2,
        -2,
        5,
        5,
        -5,
        -5
      ],
      "wave": "triangle",
      "mood": "夜航律动 · 电钢琴与切分低音",
      "meter": 4,
      "length": "0:49"
    },
    {
      "id": "dawn-return",
      "title": "明天的第一壶茶",
      "bpm": 72,
      "root": 46,
      "scale": [
        0,
        2,
        4,
        5,
        7,
        9,
        11
      ],
      "melody": [
        7,
        null,
        null,
        9,
        11,
        null,
        12,
        null,
        9,
        null,
        5,
        null,
        null,
        7,
        9,
        12,
        16,
        null,
        14,
        null,
        9,
        null,
        5,
        null,
        7,
        null,
        11,
        12,
        14,
        null,
        11,
        null,
        12,
        null,
        16,
        null,
        null,
        14,
        12,
        null,
        9,
        null,
        7,
        4,
        null,
        null,
        null,
        7,
        9,
        12,
        16,
        null,
        19,
        null,
        16,
        null,
        14,
        null,
        null,
        11,
        7,
        null,
        null,
        null
      ],
      "bass": [
        0,
        0,
        5,
        5,
        2,
        2,
        7,
        7,
        0,
        0,
        -3,
        -3,
        5,
        5,
        7,
        7
      ],
      "wave": "sine",
      "mood": "晨间慢板 · 双钢琴与八音盒",
      "meter": 4,
      "length": "0:53"
    },
    {"id": "shengdan-qingxiang", "title": "圣诞轻响", "mood": "冬夜序曲", "length": "1:54", "format": "m4a", "gain": 0.7943},
    {"id": "xingmian", "title": "星冕", "mood": "星空漫游", "length": "4:12", "format": "m4a", "gain": 0.861},
    {"id": "yuexia-zhuiji", "title": "月下追击", "mood": "月下交锋", "length": "2:29", "format": "m4a", "gain": 0.7244},
    {"id": "xiexuequ", "title": "谐谑曲", "mood": "幕间游戏", "length": "3:04", "format": "m4a", "gain": 0.9441},
    {"id": "zhuiyi", "title": "追忆", "mood": "午夜重逢", "length": "4:04", "format": "m4a", "gain": 1.0},
    {"id": "luoji-de-zhongliang", "title": "逻辑的重量", "mood": "终局推演", "length": "2:48", "format": "m4a", "gain": 0.7674}
  ]
};
