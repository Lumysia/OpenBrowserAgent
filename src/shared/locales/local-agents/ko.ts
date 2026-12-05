import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsKo: LocalAgentsLocaleMessages = {
  title: "로컬 에이전트",
  description:
    "이 컴퓨터의 코딩 에이전트(Claude Code, Codex 등)가 내 탭과 로그인 상태 그대로 이 브라우저를 사용하게 합니다. 각 에이전트는 별도의 채팅으로 표시되며 언제든 중지할 수 있습니다.",
  checking: "커넥터를 찾는 중…",
  connectorTitle: "커넥터 설치",
  connectorMissing:
    "터미널에서 이 명령을 한 번 실행하세요. 완료되면 이 페이지가 자동으로 계속됩니다.",
  connectorOutdated:
    "이 컴퓨터의 커넥터가 오래되어 로컬 에이전트를 지원하지 않습니다. 터미널에서 이 명령을 실행해 업데이트하세요.",
  connected: "연결됨",
  driving: "브라우저 사용 중",
  notFound: "이 컴퓨터에서 찾을 수 없음",
  notFoundHint: (agent: string) => `먼저 ${agent}을(를) 설치한 뒤 다시 오세요.`,
  connect: "연결",
  connecting: "연결 중…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent는 다음 명령을 실행해 ${agent}에 자신을 추가합니다:`,
  restartHint: (agent: string) =>
    `${agent}의 새 세션을 시작하면 이 브라우저를 사용할 수 있습니다.`,
  connectFailed: (agent: string) => `${agent}에 연결할 수 없습니다`,
  access: "권한",
  canAct: "작업 가능",
  readOnly: "읽기 전용",
  accessDescription:
    "읽기 전용은 페이지를 볼 수 있지만 클릭, 입력, 변경은 할 수 없습니다.",
  disconnect: "연결 해제",
  leftover: (agent: string) =>
    `${agent} 설정에 사용하지 않는 \"openbrowseragent\" 항목이 남아 있습니다. 더 이상 연결할 수 없으며, 원하면 그곳에서 삭제하세요.`,
  stop: "중지",
  chatRunning:
    "로컬 에이전트가 브라우저를 사용하고 있습니다. 단계가 여기에 표시됩니다.",
  chatEnded:
    "이 채팅에서 로컬 에이전트가 브라우저를 사용했습니다. 여기서는 이어서 할 수 없습니다.",
};
