// 던전모드 「블랙게이트」 스토리. who: sys(내레이션)·oracle(관제관)·gk(강도현)·A/B(참가자 이름이 들어감)
// img: cut/<이름>.webp, 'mon:<이름>'이면 mon/<이름>.webp
export const ORDER = ['intro', 'op2', 'op3', 'op4', 'op5', 'clear'];
export const STORY = {
  intro: [
    { img: 'city', who: 'sys', text: "2027년, 대한민국. 6개월 전부터 도시 곳곳에 정체불명의 '균열'이 열리기 시작했다." },
    { img: 'city', who: 'sys', text: '정부는 가스 폭발과 싱크홀이라고 발표했다. 진실을 아는 사람은 거의 없다.' },
    { img: 'oracle', who: 'oracle', text: '블랙게이트 2기, 들리나. 관제관 오라클이다.' },
    { img: 'oracle', who: 'oracle', text: '석 달 전, 1기 팀이 균열 안에서 전원 실종됐다. 그래서 너희가 여기 있는 거다.' },
    { img: 'oracle', who: 'A', text: '신입한테 너무 무거운 첫 출동 아닙니까?' },
    { img: 'oracle', who: 'oracle', text: '불평은 살아서 돌아와서 해라.' },
    { img: 'subway', who: 'oracle', text: '첫 작전, 폐쇄된 지하철역. 역사 안에 변이체 신호가 다수 잡혔다. 전부 정리해라.' },
    { img: 'subway', who: 'B', text: '{A}, 등 뒤는 내가 본다. 가자.' },
  ],
  op2: [
    { img: 'subway', who: 'oracle', text: '하이브 마더 신호 소멸. …잘했다, 신입들.' },
    { img: 'subway', who: 'B', text: '오라클, 승강장에서 이걸 찾았습니다. 부서진 바디캠, 1기 장비예요.' },
    { img: 'oracle', who: 'oracle', text: '…분석팀에 넘기지. 다음 목적지는 문 닫은 대학병원이다.' },
    { img: 'hospital', who: 'sys', text: '[복원된 바디캠 음성] 균열 안에 뭔가 있다. 이건 문이 아니야. …누군가 열고 있어.' },
    { img: 'hospital', who: 'A', text: '누군가 연다고? 저게 저절로 생기는 게 아니었어?' },
    { img: 'hospital', who: 'oracle', text: '잡담은 거기까지. 병동 신호가 이상하다. 눈에 보이는 걸 전부 믿지 마라.' },
  ],
  op3: [
    { img: 'hospital', who: 'oracle', text: '팬텀 소멸 확인. 다음은 서해 컨테이너 항만이다.' },
    { img: 'port', who: 'oracle', text: '컨테이너 하나가 안쪽에서부터 찢어졌다. 대형 개체가 숨어 있다.' },
    { img: 'port', who: 'A', text: '오라클, 1기 팀장이 어떤 사람이었는지 물어봐도 됩니까?' },
    { img: 'oracle', who: 'oracle', text: '강도현. 내 동기였고, 최고의 요원이었다. …지금은 작전에 집중해.' },
    { img: 'port', who: 'B', text: '장갑이 두꺼운 놈이라면 수류탄은 아껴 둬야겠네.' },
  ],
  op4: [
    { img: 'port', who: 'B', text: '오라클… 컨테이너 안에서 1기 대원들 군번줄을 찾았습니다.' },
    { img: 'port', who: 'A', text: '그런데 팀장 것만 없어요.' },
    { img: 'oracle', who: 'oracle', text: '……' },
    { img: 'plant', who: 'oracle', text: '누군가 균열로 발전소 전력을 끌어다 쓰고 있다. 균열을 키우려는 거다.' },
    { img: 'oracle', who: 'oracle', text: '만약 그게 그 사람이라면… 쏠 수 있겠나?' },
    { img: 'plant', who: 'A', text: '그건 그때 가서 정하죠. 지금은 불부터 끕시다.' },
  ],
  op5: [
    { img: 'plant', who: 'oracle', text: '이그니스 소멸. 발전소 전력 차단. 균열이 불안정해졌다.' },
    { img: 'team', who: 'oracle', text: '지금이 유일한 기회다. 균열 핵심부로 진입해라. …돌아올 길은 장담 못 한다.' },
    { img: 'team', who: 'B', text: '{A}, 살아서 나가면 밥은 네가 사.' },
    { img: 'team', who: 'A', text: '좋아. 대신 너도 꼭 살아서 나가.' },
    { img: 'mon:gate', who: 'gk', text: '…오라클. 아직도 그 자리에 있나.' },
    { img: 'mon:gate', who: 'gk', text: '균열은 막을 수 없어. 이쪽에서 보면 너희도 알게 될 거다.' },
    { img: 'oracle', who: 'oracle', text: '도현아… 미안하다. 블랙게이트, 사격을 허가한다.' },
  ],
  clear: [
    { img: 'dawn', who: 'sys', text: '균열 신호 소멸. 도시 위의 균열이 천천히 닫힌다.' },
    { img: 'oracle', who: 'oracle', text: '…수고했다. 그리고, 고맙다.' },
    { img: 'dawn', who: 'A', text: '1기 팀장님도… 이제 쉬실 수 있겠죠.' },
    { img: 'oracle', who: 'oracle', text: '그래. 이제 집에 가라. 너희는 더 이상 신입이 아니다.' },
    { img: 'dawn', who: 'sys', text: '[경고] 남해 상공에서 균열 신호 1건 추가 감지.' },
  ],
};
// 대사 한 줄이 화면에 머무는 시간(초)
export const lineSec = text => Math.max(3, Math.min(8, Math.ceil(2 + text.length / 10)));
