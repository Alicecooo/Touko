import { defineMessages } from "../i18n/messages";

/** What `touko` prints before the interface opens: the usage and the argument problems. */
export const mainMessages = defineMessages({
  en: {
    usage: [
      "Usage: touko [--version | --help]",
      "",
      "Opens the terminal interface of a Touko host.",
      "",
      "Options:",
      "  --version       Print the version",
      "  --help, -h      Print this help",
      "",
      "Settings file: {config}",
      "",
      "Environment:",
      "  TOUKO_TUI_CONFIG  Use this settings file instead",
      "  TOUKO_TOKEN       The token for the resident host, over the one in the settings",
      "  TOUKO_HOST_BIN    The touko-host program to start or install",
    ].join("\n"),
    unknownArgument: "touko: unknown argument {arg}",
    needsTerminal:
      "touko needs to run in a terminal: stdin and stdout must both be one.",
  },
  zh: {
    usage: [
      "用法：touko [--version | --help]",
      "",
      "打开 Touko host 的终端界面。",
      "",
      "选项：",
      "  --version       显示版本",
      "  --help, -h      显示这份说明",
      "",
      "设定文件：{config}",
      "",
      "环境变量：",
      "  TOUKO_TUI_CONFIG  改用这个设定文件",
      "  TOUKO_TOKEN       常驻 host 的令牌，优先于设定里的",
      "  TOUKO_HOST_BIN    要启动或安装的 touko-host 程序",
    ].join("\n"),
    unknownArgument: "touko：不认识的参数 {arg}",
    needsTerminal: "touko 需要在终端里运行：stdin 和 stdout 都得是终端。",
  },
});
