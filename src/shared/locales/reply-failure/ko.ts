import type { ReplyFailureLocaleMessages } from "./en-US";

export const replyFailureKo: ReplyFailureLocaleMessages = {
  signIn: "{name} 로그인이 만료됐어요.",
  signInMissing: "이 기기에서는 {name}에 로그인하지 않았어요.",
  signInAgain: "다시 로그인",
  keyRejected: "{name}에서 API 키를 받아주지 않았어요.",
  openKey: "API 키 열기",
  rateLimited:
    "{name}에서 요청을 제한하고 있어요. 몇 분 뒤에 다시 시도해 주세요.",
  rateLimitedAt:
    "{name}에서 요청을 제한하고 있어요. {time} 이후에 다시 시도해 주세요.",
  quotaPlan: "{name} 사용량 한도에 도달했어요.",
  quotaPlanResets: "{name} 사용량 한도에 도달했어요. {time}에 초기화돼요.",
  quotaWorkspace:
    "{name} 워크스페이스가 사용량 한도에 도달했어요. 워크스페이스 관리자에게 한도를 높여 달라고 요청해 주세요.",
  quotaCredit:
    "{name}의 크레딧 또는 할당량을 모두 썼어요. 웹사이트에서 크레딧을 충전하거나 요금제를 확인한 뒤 다시 시도해 주세요.",
  unavailable: "{name} 쪽에 문제가 생겼어요. 잠시 후에 다시 시도해 주세요.",
  offline: "{name}에 연결하지 못했어요. 연결을 확인하고 다시 시도해 주세요.",
  retry: "다시 시도",
};
