/**
 * 두피로그 문제 검증 설문을 Google 설문지로 만든다.
 * 사용법: script.google.com → 새 프로젝트 → 이 코드를 붙여 넣기 → createSurvey 실행 → 권한 승인
 *        → 아래 "실행 로그"에 편집 링크와 응답 링크가 찍힌다.
 */
function createSurvey() {
  const form = FormApp.create('두피·머리카락 고민 설문 (2분)');
  var description = '대학 캡스톤 프로젝트 팀이 두피 관리 앱을 만들기 전에 실제 고민을 확인하려고 받는 설문입니다. 10문항 안팎, 2분이면 끝납니다. 익명이며 응답은 프로젝트 기획에만 씁니다.';
  form.setDescription(description);
  form.setCollectEmail(false);
  form.setProgressBar(false);

  // 1. 거르는 질문: 고민이 없으면 바로 제출
  const screener = form.addMultipleChoiceItem()
    .setTitle('최근 1년 안에 두피나 머리카락 때문에 걱정한 적이 있습니까?')
    .setRequired(true);

  const page = form.addPageBreakItem().setTitle('고민에 대해');

  screener.setChoices([
    screener.createChoice('있다', page),
    screener.createChoice('없다', FormApp.PageNavigationType.SUBMIT),
  ]);

  const worries = ['탈모·머리숱', '비듬·각질', '기름짐', '가려움·붉어짐'];

  form.addCheckboxItem()
    .setTitle('어떤 걱정이었습니까? (모두 선택)')
    .setChoiceValues(worries)
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('그중 가장 큰 걱정 하나를 고른다면?')
    .setChoiceValues(worries)
    .showOtherOption(true)
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('그 걱정 때문에 실제로 해 본 것은? (모두 선택)')
    .setChoiceValues([
      '샴푸나 두피 제품을 바꿨다',
      '영양제나 약을 먹거나 발랐다',
      '병원(피부과 등)에 갔다',
      '미용실·두피 관리실에서 두피 진단을 받았다',
      '검색만 해 봤다',
      '아무것도 하지 않았다',
    ])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('최근 1년간 여기에 쓴 돈은 대략 얼마입니까?')
    .setHelpText('샴푸·제품, 영양제, 병원, 관리실을 모두 합쳐서')
    .setChoiceValues(['쓰지 않았다', '5만 원 미만', '5만~20만 원', '20만~50만 원', '50만 원 이상'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('샴푸나 제품을 바꾼 뒤, 효과가 있는지 어떻게 판단했습니까?')
    .setChoiceValues([
      '느낌으로 판단했다',
      '거울이나 사진으로 확인했다',
      '다른 사람이 말해 줬다',
      '판단하지 못했다',
      '바꾼 적이 없다',
    ])
    .showOtherOption(true)
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('내 두피 상태를 직접 확인해 본 적이 있다면, 어떻게 했습니까?')
    .setHelpText('없으면 "없음"이라고 적어 주세요.')
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('몇 주 이상 꾸준히 기록해 본 것이 있습니까? (모두 선택)')
    .setChoiceValues(['체중', '피부 상태', '운동', '식단', '없다'])
    .showOtherOption(true)
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('지금 내 두피에 대해 가장 알고 싶은 것 한 가지는 무엇입니까?')
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('나이대')
    .setChoiceValues(['10대', '20대 초반', '20대 후반', '30대', '40대 이상'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('성별')
    .setChoiceValues(['여성', '남성', '답하지 않음'])
    .setRequired(true);

  form.addTextItem()
    .setTitle('15분 정도 이야기를 들려주실 수 있다면 연락처를 남겨 주세요. (선택)')
    .setHelpText('카카오톡 ID나 전화번호. 인터뷰 연락에만 쓰고 학기가 끝나면 지웁니다.');

  form.setConfirmationMessage('응답이 저장됐습니다. 고맙습니다.');

  Logger.log('편집 링크: ' + form.getEditUrl());
  Logger.log('응답 링크: ' + form.getPublishedUrl());
}
