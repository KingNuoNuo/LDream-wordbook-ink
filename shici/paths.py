"""程序资源目录和用户数据目录（安卓版专用）。"""
from __future__ import annotations

import os
from pathlib import Path

from . import DATA_DIR_NAME


def resource_dir() -> Path:
    """随程序分发的只读文件（界面、词典）所在目录。

    安卓版把大体积词典从 Python 包里挪到了 assets，由 Java 侧流式复制到
    <files>/res（见 MainActivity.prepareRes），这里用 SHICI_RES 指向那个目录。
    """
    override = os.environ.get("SHICI_RES")
    if override:
        return Path(override)
    return Path(__file__).resolve().parent


def user_data_dir() -> Path:
    """学习记录存放位置。安卓版由 android_main.py 通过 SHICI_DATA 指定。"""
    override = os.environ.get("SHICI_DATA")
    p = Path(override) if override else Path.home() / ".local" / "share" / DATA_DIR_NAME.lower()
    p.mkdir(parents=True, exist_ok=True)
    return p
