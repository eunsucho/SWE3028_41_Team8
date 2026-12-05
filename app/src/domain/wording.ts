/** 의학적 진단이 아니라는 안내. 화면·공유 글 어디서나 이 문장 하나만 쓴다 (11/29 문구 검수) */
export const MEDICAL_NOTE = '본 서비스에서 제공하는 정보는 일반적인 건강 정보이며, 의학적 진단이나 치료를 대체할 수 없습니다.';

const JOINER = '‍';

/**
 * 안드로이드는 한글을 글자 단위로 줄바꿈한다("좋아/요"). 단어 안 글자 사이에 보이지 않는 이음 글자를 넣어 띄어쓰기에서만 넘어가게 한다.
 * 웹은 word-break, iOS는 lineBreakStrategyIOS로 같은 일을 한다 (components/ui Text).
 */
export const keepWords = (s: string) => s.replace(/([가-힣])(?=[가-힣0-9A-Za-z.,!?:;·…%)\]'"’”])/g, `$1${JOINER}`);
