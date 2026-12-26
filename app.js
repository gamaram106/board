{
// 칸 번호 p = 줄*7 + 칸 (0줄이 맨 앞). 유닛 = {p, c:챔피언 키, s:별, i:[아이템 키]}
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
// ---- 데이터: RAW(롤체지지 공개 데이터를 줄인 것) → 화면에서 쓰는 표. 새로 받을 때마다 다시 만든다 ----
let CHAMPS, ITEMS, TRAITS, DECKS, VER, CH, IT, TR, TN, MIX;
const ICON = {scaleHealth: '체력', scaleAD: '공격력', scaleAP: '주문력', scaleAS: '공격 속도', scaleArmor: '방어력', scaleMR: '마법 저항력', scaleCrit: '치명타 확률', scaleCritMult: '치명타 피해', scaleDA: '피해 증폭', scaleDR: '내구력', scaleSV: '모든 피해 흡혈', Mana: '마나', scaleMana: '마나', TFTManaRegen: '마나 재생', Star: '★'};
// 게임 중에만 숫자가 채워지는 자리(?)는 여기서 알 수 없으니 그 줄이나 그 문장만 뺀다. 이름이 여럿 나란히 있으면(일류 비트) 이름은 남긴다
const GAP = /(?:^|[\s(/:+~])\?/, inPar = s => String(s ?? '').replace(/ ?\([^()]*\?[^()]*\)/g, '');
const known = s => { const L = inPar(s).split(/<br\s*\/?>/), pct = L.map(l => /^\s*([^:.]+): \?%\s*(?:%i:\w+%\s*)*$/.exec(l)?.[1]), rest = L.filter(l => !GAP.test(l)).join(' '), kinds = pct.filter(n => n && !rest.includes(n)), at = pct.indexOf(kinds[0]);
  return L.map((l, i) => !GAP.test(l) ? l : kinds.length > 1 && i === at ? `능력치 종류: ${kinds.join(', ')}` : l.split(/(?<=[.!])\s+/).filter(x => !GAP.test(x)).join(' ')).filter(l => l.trim()).join('<br>').replace(/(\d{4,})<br>(?=\d{4,}(?:<|$))/g, '$1, '); };
const plain = s => known(s).replace(/%i:(\w+)%/g, (_, k) => ICON[k] ? ' ' + ICON[k] + ' ' : '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ,/g, ',').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
const tri = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) && a[0] ? a : null;
const skillText = s => plain(s.replace(/\(((?:%i:\w+%)+)\)/g, (_, k) => ` (${[...k.matchAll(/%i:(\w+)%/g)].map(m => ICON[m[1]]).filter(Boolean).join(', ')} 비례)`).replace(/\([^()]*: ?(?:\/\d+)?(?:%i:\w+%)?\)/g, ''));
const AKA = {Akali: '블링', AkaliAP: 'K/DA', RakanClone: '분신'};
// 찾기: 영어 특성은 한글로도 찾는다. 새 시즌에 영어 이름 특성이 나오면 여기에 적는다
const CALL = {Heartsteel: ['하트스틸', '하스틸'], KDA: ['케이디에이', '케다'], TrueDamage: ['트루데미지', '트루대미지', '트루뎀', '트뎀'], IonicSpark: ['아이오닉스파크', '이오닉스파크'], EDM: ['이디엠'], RnB: ['알앤비', '알엔비']};
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// 한글 찾기. 그대로 있거나 첫소리(ㅋㅇㄴ)가 맞는 것을 먼저 찾고, 하나도 없을 때만 느슨하게(loose) 본다: 덜 친 글자(그라를 치는 중의 글)와 줄임말(트페, 그브)
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'], syl = c => { const n = c ? c.charCodeAt(0) - 44032 : -1; return n >= 0 && n < 11172 ? n : -1; }, cho = c => syl(c) < 0 ? c : CHO[syl(c) / 588 | 0];
let loose = false; const loosely = f => { const was = loose; loose = true; try { return f(); } finally { loose = was; } }, find = f => { const l = f(); return l.length ? l : loosely(f); };
const same = (q, n, next, end) => { // 친 글자 q가 이름의 글자 n에 맞나. next: 이름의 다음 글자, end: 마지막으로 친 글자인가
  if (q === n) return true; if (CHO.includes(q)) return cho(n) === q; const a = syl(q), b = syl(n); if (!loose || !end || a < 0 || b < 0) return false;
  return a % 28 ? a - a % 28 === b && !!next && JONG[a % 28] === cho(next) : b - b % 28 === a;
};
const at1 = (n, q, i) => { for (let j = 0; j < q.length; j++) if (i + j >= n.length || !same(q[j], n[i + j], n[i + j + 1], j === q.length - 1)) return false; return true; };
const nick = (n, q) => { if (q.length < 2 || !same(q[0], n[0])) return false; let i = 0; for (const c of n) if (i < q.length && same(q[i], c)) i++; return i === q.length; }; // 첫 글자가 같고 나머지가 차례로 들어 있다
const like = (name, q) => { const n = norm(name); if (at1(n, q, 0)) return 3; if (q.length > 1 || !CHO.includes(q)) for (let i = 1; i <= n.length - q.length; i++) if (at1(n, q, i)) return 2; return loose && nick(n, q) ? 1 : 0; }; // 3 앞에서부터, 2 가운데, 1 줄임말, 0 없음
const terms = s => s.trim().split(/\s+/).map(norm).filter(Boolean); // 띄어 쓴 말은 순서와 상관없이 모두 맞아야 한다
const isTrait = (k, q) => !!TR[k] && [TR[k].n, ...CALL[k] || []].some(n => q.length > 1 ? like(n, q) : norm(n) === q); // 한 글자는 이름이 똑같을 때만(락)
const callers = q => { const f = () => CHAMPS.filter(c => like(c.n, q) || (/^[a-z]{3,}$/.test(q) && c.k.toLowerCase().startsWith(q))).map(c => c.k), l = f(); return new Set(l.length || Object.keys(TR).some(t => isTrait(t, q)) ? l : loosely(f)); }; // 이 말로 부르는 챔피언들
const kindOf = i => i.isNormal ? 'normal' : i.isEmblem ? 'emblem' : i.isRadiant ? 'radiant' : i.isArtifact ? 'artifact' : i.isFromItem ? 'part' : null;
// 아이템 수치. [이름, %인지]
const STAT = {hp: ['체력', 0], hpp: ['최대 체력', 1], ad: ['공격력', 1], ap: ['주문력', 1], as: ['공격 속도', 1], ar: ['방어력', 0], mr: ['마법 저항력', 0], cr: ['치명타 확률', 1], mn: ['마나 재생', 0], sv: ['모든 피해 흡혈', 1], da: ['피해 증폭', 1], dr: ['내구력', 1], rg: ['공격 사거리', 0]};
const FROM = {scaleHealth: 'hp', scaleAD: 'ad', scaleAP: 'ap', scaleAS: 'as', scaleArmor: 'ar', scaleMR: 'mr', scaleCrit: 'cr', TFTManaRegen: 'mn', Mana: 'mn', scaleMana: 'mn', scaleSV: 'sv', scaleDA: 'da', scaleDR: 'dr'};
const byName = Object.fromEntries(Object.entries(STAT).map(([k, v]) => [v[0], k]));
function itemInfo(i) { // st = 늘 붙는 수치, more = 전투 중에 조건이 맞아야 붙는 효과(숫자에 넣지 않고 글로 보여준다)
  const st = {}, more = [], add = (k, v, o = st) => { if (k) o[k] = Math.round(((o[k] || 0) + +v) * 100) / 100; };
  for (const m of String(i.fromDesc || '').matchAll(/%i:(\w+)%\s*\+?([\d.]+)/g)) add(FROM[m[1]], m[2]);
  if (i.isFromItem) return {st, more};
  for (const line of inPar(i.desc).split(/<br\s*\/?>/)) {
    const L = line.replace(/%i:\w+%/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); let m;
    if (!L || /^(\.\.\.|\[|고유 - |진귀 - |재사용 대기시간|2가지 효과 획득|(화상|상처|파열|파쇄|둔화|정밀): )|: \?$|지혜가 깃들어|없는 게 없습니다/.test(L)) continue;
    if (m = /^(탱커 및 전사|기타 역할군): (.+?) ([\d.]+)%? 획득/.exec(L)) { const o = st[m[1][0] === '탱' ? 'front' : 'rest'] = {}; for (const n of m[2].split(' 및 ')) add(byName[n], m[3], o); continue; }
    if (L[0] === '•') { for (const [, n, v] of L.matchAll(/([가-힣 ]+?) ([\d.]+)%/g)) add(byName[n.trim()], v); continue; }
    for (let s of L.split(/(?<=[^\d.][.!]) +/)) {
      s = s.replace(/[.!]$/, '').trim(); if (/^장착 시 역할군에 따라/.test(s)) continue;
      if (m = /^최대 체력(?:을)? ([\d.]+)% (?:획득|얻습니다)(?: 및 )?/.exec(s)) { add('hpp', m[1]); s = s.slice(m[0].length); }
      else if (m = /^내구력 ([\d.]+)% 획득$/.exec(s)) { add('dr', m[1]); s = ''; }
      else if (m = /^모든 요소로부터 얻는 (공격력|주문력) ([\d.]+)% 증가\??$/.exec(s)) { add(byName[m[1]] + 'x', m[2]); s = ''; }
      else if (m = /^공격 사거리(?:가)? \+(\d+) 증가(하며 )?/.exec(s)) { add('rg', m[1]); s = m[2] ? '공격 사거리가 ' + s.slice(m[0].length) : ''; }
      else if (m = /공격 속도는 ([\d.]+)에서 고정/.exec(s)) { st.fix = +m[1]; s = ''; }
      else if (/^정밀(?:을)? (획득|얻습니다)$/.test(s)) { st.pr = 1; s = '스킬 피해에도 치명타 적용'; }
      else if (/^(아군의 최대 팀 규모|장착 시 [^.]*특성 획득$)/.test(s)) s = '';
      s = s.replace(/(\S+)의 \?만큼/g, '$1에 비례해').replace(/\?의 추가/g, '추가').replace(/ \((중첩 가능|중첩 불가)\)/, ', $1').trim();
      if (more.length && (m = /^(\([^)]*\)) ?(.*)$/.exec(s))) { more[more.length - 1] += ' ' + m[1]; s = m[2]; }
      if (s && !s.includes('?')) more.push(s);
    }
  }
  return {st, more};
}
// 스탯 아이콘. 그림: 라이엇 게임즈, 받은 곳: 롤체지지. 이름은 올리거나 누르면 뜬다
const SI = {
  '체력': ['#2fcf86', 'NM17.0327 3.70947C13.8016 1.23654 10 6.0224 10 6.0224C10 6.0224 6.19837 1.23654 2.96732 3.70947C-2.51729 7.90735 9.07245 17.2661 10 18C10.9276 17.2661 22.5173 7.90735 17.0327 3.70947Z'],
  '공격력': ['#f79a2e', 'NM2.40625 15.5389L1 14.166L12.4818 1L13.8881 2.3729L2.40625 15.5389ZM11.9564 7.05466L8.40214 11.829C8.7467 12.9859 8.64471 14.2296 8.11624 15.3152C7.64626 16.1356 7.10044 16.9102 6.48592 17.6291C6.48592 17.6291 12.5513 19.4879 16.0515 14.8833C19.0571 10.942 17.6896 5.7666 17.6896 5.7666C16.7632 6.68727 15.6129 7.35175 14.3517 7.69483C13.5088 7.69437 12.6816 7.46795 11.9564 7.03924V7.05466Z'],
  '주문력': ['#9c8fff', 'NM2 18L7.6216 9.80133L4.35628 9.54626L10.7997 2.87802C10.7997 2.87802 14.7922 0.596962 17.1121 3.38815C19.4321 6.17934 16.4722 10.02 16.4722 10.02L10.916 15.6315L10.4288 12.1043L2 18Z'],
  '공격 속도': ['#f8b840', 'NM3.32353 15.8091L2 14.565L12.8064 2.6548L14.1299 3.89894L3.32353 15.8091ZM12.3119 8.11881L8.9667 12.4333C9.29162 13.4782 9.19503 14.6089 8.69764 15.5836C8.25206 16.3235 7.73835 17.0202 7.16322 17.6645C7.16322 17.6645 12.8718 19.3451 16.1661 15.1835C18.995 11.6111 17.7078 6.93288 17.7078 6.93288C16.8272 7.77046 15.7489 8.3712 14.5735 8.67903C13.7843 8.68715 13.0061 8.49437 12.3119 8.11881ZM10.1302 3.06225V2H3.15627V3.83346H9.47575L10.1302 3.06225ZM8.08678 5.31769V5.24493H3.14173V7.07839H6.48691L8.08678 5.31769ZM5.35973 8.31525H3.17809V10.1487H3.73804L5.35973 8.31525Z'],
  '방어력': ['#f87f80', 'NM2 2V11.3655C2 11.5509 2.248 14.0082 5.32 16.3032C6.79306 17.3359 8.35938 18.2386 10 19C11.6436 18.2394 13.2127 17.3368 14.688 16.3032C17.752 13.985 17.992 11.5509 18 11.3655V2H2ZM16.944 11.3191C16.944 11.5741 16.624 13.5368 14.048 15.4609C12.7717 16.3624 11.4174 17.1562 10 17.8332C8.58374 17.1543 7.22958 16.3607 5.952 15.4609C3.368 13.5291 3.08 11.5973 3.056 11.3268V3.05092H16.944V11.3191ZM7.824 13.7377C6.98106 13.034 6.43691 12.0543 6.296 10.9868V5.76318H13.68V10.9868C13.5291 12.053 12.9834 13.0302 12.144 13.7377C11.477 14.3051 10.7534 14.8072 9.984 15.2368C9.21456 14.8072 8.49101 14.3051 7.824 13.7377Z'],
  '마법 저항력': ['#9aa9ff', 'NM10 2.53545C11.4764 2.53545 12.9195 2.97323 14.1471 3.79345C15.3746 4.61366 16.3313 5.77948 16.8964 7.14344C17.4613 8.50742 17.6091 10.0083 17.3211 11.4563C17.0331 12.9042 16.3221 14.2343 15.2783 15.2783C14.2343 16.3221 12.9042 17.0331 11.4563 17.3211C10.0083 17.6091 8.50741 17.4613 7.14344 16.8964C5.77948 16.3313 4.61368 15.3746 3.79346 14.1471C2.97325 12.9195 2.53546 11.4764 2.53546 10C2.5375 8.02091 3.3246 6.12346 4.72403 4.72403C6.12347 3.32459 8.02091 2.53749 10 2.53545ZM10 1.5C8.31886 1.5 6.67547 1.99851 5.27765 2.9325C3.87984 3.86649 2.79038 5.19401 2.14703 6.74718C1.50369 8.30035 1.33535 10.0094 1.66333 11.6583C1.9913 13.3071 2.80086 14.8217 3.9896 16.0104C5.17834 17.1991 6.6929 18.0087 8.34173 18.3366C9.99057 18.6647 11.6996 18.4963 13.2528 17.853C14.806 17.2096 16.1335 16.1202 17.0675 14.7224C18.0015 13.3245 18.5 11.6811 18.5 10C18.5 7.74566 17.6045 5.58366 16.0104 3.9896C14.4164 2.39554 12.2544 1.5 10 1.5ZM13.9718 10C13.9718 9.21445 13.7389 8.44652 13.3025 7.79336C12.866 7.1402 12.2457 6.63113 11.52 6.33051C10.7942 6.0299 9.99559 5.95125 9.22515 6.1045C8.45468 6.25776 7.74697 6.63604 7.19151 7.19151C6.63604 7.74697 6.25776 8.45467 6.1045 9.22512C5.95125 9.9956 6.0299 10.7942 6.33053 11.52C6.63114 12.2457 7.14022 12.866 7.79338 13.3024C8.44655 13.7388 9.21445 13.9718 10 13.9718C11.0528 13.9697 12.0619 13.5507 12.8062 12.8062C13.5507 12.0618 13.9698 11.0528 13.9718 10Z'],
  '치명타 확률': ['#f27272', 'NM14.8387 9.77724L12.2677 4.57095L12.053 8.54277L2 2L8.54278 12.053L4.57096 12.2677L9.7773 14.8386L2 18H18V2L14.8387 9.77724Z'],
  '치명타 피해': ['#f27272', 'NM19 18H5.09043L11.851 15.2525L7.32637 13.0166L10.7787 12.8303L5.09043 4.09043L13.8303 9.77871L14.0166 6.32637L16.2525 10.851L19 4.09043V18Z|NM5.09043 2.45391H7.54609V4.09043H5.09043V6.54609H3.45391V4.09043H1V2.45391H3.45391V0H5.09043V2.45391Z'],
  '사거리': ['#d9a284', 'NM7.55156 14.1183C8.52479 15.2687 9.30048 16.5811 9.83281 18H8.58125C8.09963 16.8394 7.44512 15.7647 6.63906 14.8119L7.54688 14.1183H7.55156Z|NM18 11.6191L16.6469 8.41062C16.3173 7.63068 15.339 7.38285 14.675 7.90921L2 17.9953L12.0891 5.32403C12.6156 4.66527 12.3677 3.68222 11.5875 3.35273L8.37813 2H18V11.6191Z|NM12.8891 9.99766C14.8459 12.248 16.2256 14.9899 16.8188 17.9953H15.7188C15.1408 15.2385 13.853 12.725 12.0484 10.6522L12.8891 9.99766Z|NM2 10.5256C3.38886 10.9361 4.68177 11.5483 5.8375 12.3438C5.62965 12.6581 5.41723 12.9684 5.20938 13.2826V13.2764C4.79367 12.9672 4.27119 12.6225 3.6375 12.3032C3.03944 12.0044 2.48152 11.7926 2 11.6456V10.5256Z|NM2 4.34619C4.87452 4.65535 7.54168 5.6542 9.82813 7.17973L9.16875 8.00605C7.0699 6.61737 4.6261 5.69998 2 5.39588V4.34619Z'],
  '마나': ['#2cb8ff', 'NM14.6231 7.14056C13.3661 5.24379 11.8096 3.51307 10 2C8.19167 3.51225 6.63773 5.24315 5.38499 7.14056C4.30513 8.7025 3.65934 10.4661 3.5 12.2883C3.5 13.8031 4.18481 15.2559 5.4038 16.3271C6.62278 17.3982 8.2761 18 10 18C11.7239 18 13.3772 17.3982 14.5962 16.3271C15.8152 15.2559 16.5 13.8031 16.5 12.2883C16.3416 10.4669 15.6988 8.70368 14.6231 7.14056Z'],
  '마나 재생': ['#2cb8ff', 'NM12.8007 4.09043C14.2481 5.40548 15.4923 6.91037 16.4978 8.55879C17.3582 9.91757 17.8732 11.451 18 13.0342C18 14.351 17.4524 15.6151 16.4772 16.5463C15.5022 17.4772 14.1795 17.9998 12.8007 18C11.4216 18 10.0978 17.4774 9.12257 16.5463C8.14737 15.6151 7.59974 14.351 7.59974 13.0342C7.72728 11.4503 8.245 9.91651 9.10882 8.55879C10.1109 6.90977 11.3544 5.4048 12.8007 4.09043Z|NM6.49973 2.76152H9.19991V4.60195H6.49973V7.36348H4.70018V4.60195H2V2.76152H4.70018V0H6.49973V2.76152Z'],
  '모든 피해 흡혈': ['#f5415f', 'NM4.87322 17C4.87322 17 1.00409 13.4523 1.00409 11.7107V5.63917C1.0003 5.60433 1.0003 5.5692 1.00409 5.53436C0.989119 5.33846 1.01536 5.14163 1.08113 4.95618C1.1469 4.77074 1.2508 4.60067 1.38633 4.45664C1.52186 4.31261 1.68608 4.19771 1.86874 4.11913C2.0514 4.04056 2.24856 4 2.44786 4C2.64717 4 2.84433 4.04056 3.02699 4.11913C3.20964 4.19771 3.37387 4.31261 3.5094 4.45664C3.64493 4.60067 3.74883 4.77074 3.8146 4.95618C3.88037 5.14163 3.90661 5.33846 3.89164 5.53436C3.89164 5.53436 3.80166 7.55818 3.89164 10.6302C4.09109 12.7707 4.41885 14.8977 4.87322 17ZM15.1309 17C15.1309 17 19 13.4523 19 11.7107V5.63917C19 5.63917 19 5.57468 19 5.53436C19 5.15799 18.8483 4.79703 18.5783 4.5309C18.3084 4.26478 17.9422 4.11525 17.5603 4.11525C17.1785 4.11525 16.8124 4.26478 16.5423 4.5309C16.2723 4.79703 16.1207 5.15799 16.1207 5.53436C16.1207 5.53436 16.2106 7.55818 16.1207 10.6302C15.9155 12.7705 15.585 14.8973 15.1309 17ZM7.15544 7.32436L7.97343 8.35643L9.49489 6.42936L11.319 8.54994L12.3661 7.27598L14.1002 10.7592L15.2127 5.11507L13.6585 7.53399L12.5624 5.34084L11.3354 6.95345L9.51943 4.83287L8.01432 6.74382L6.84459 5.33278L6.02659 7.43724L4.3906 5.1957L5.79755 10.9688L7.15544 7.32436Z'],
  '피해 증폭': ['#dcc27d', 'NM17.2088 15.3805L11.8352 13.9461L10 20L8.16484 13.9461L2.79121 15.3805L10 2L17.2088 15.3805Z|NM2.18301 12.9723L2.79121 6.30137L1 5.29766L7.76055 2L2.18301 12.9723Z|NM19 5.29766L17.2088 6.30137L17.817 12.9723L12.2395 2L19 5.29766Z'],
  '내구력': ['#6be698', 'NM13.4531 6.54688V13.4531H6.54688V6.54688H13.4531Z|EM7.29844 2C7.81844 2.96479 8.82641 3.62812 10 3.62813C11.1736 3.62813 12.1816 2.96559 12.7016 2H18V7.29844C17.0352 7.81844 16.3719 8.82641 16.3719 10C16.3719 11.1736 17.0344 12.1816 18 12.7016V18H12.7016C12.1816 17.0352 11.1736 16.3719 10 16.3719C8.82641 16.3719 7.81844 17.0344 7.29844 18H2V12.7016C2.96479 12.1816 3.62813 11.1736 3.62813 10C3.62812 8.82641 2.96559 7.81844 2 7.29844V2H7.29844ZM4.55 4.55V15.45H15.45V4.55H4.55Z'],
  '팀 자리': ['#ffcf4a', 'EM10 1.5 17.4 5.75V14.25L10 18.5 2.6 14.25V5.75ZM10 5.2A2.4 2.4 0 1 0 10 10 2.4 2.4 0 0 0 10 5.2ZM5.9 14.4C6.1 12.3 7.7 11.1 10 11.1S13.9 12.3 14.1 14.4Z']
};
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.values(SI).map(([, d], n) => `<symbol id="si${n}" viewBox="0 0 20 20">${d.split('|').map(x => `<path d="${x.slice(1)}"${x[0] === 'E' ? ' fill-rule="evenodd"' : ''}/>`).join('')}</symbol>`).join('')}</svg>`);
const SN = Object.keys(SI), si = (n, name = n) => SI[n] ? `<span class="si" role="img" aria-label="${name}" data-tip="${name}" style="color:${SI[n][0]}"><svg viewBox="0 0 20 20" aria-hidden="true"><use href="#si${SN.indexOf(n)}"/></svg></span>` : esc(n);
const WORD = /모든 피해 흡혈|치명타 확률|치명타 피해|마법 저항력|공격 속도|(?<!근접 )(?:공격 )?사거리|마나 재생|피해 증폭|내구력|방어력|공격력|주문력|체력|마나(?!자네|무네)/g;
const sx = s => s.replace(/\(([^()]*) 비례\)/g, (m, a) => a.split(', ').every(n => SI[n]) ? a.replace(/, /g, '') : m).replace(/치명타 피해량([이을은]?)/g, (m, a) => '치명타 피해' + ({이: '가', 을: '를', 은: '는'}[a] || '')).replace(/(모든 피해 흡혈|피해 증폭)량/g, '$1').replace(WORD, n => si(n.replace(/^공격 (?=사거리)/, ''))); // 글 속의 스탯 이름을 아이콘으로 바꾼다
const statHtml = i => [...Object.entries(i.st).filter(([k]) => STAT[k]).map(([k, v]) => [k === 'hpp' ? '체력' : k === 'rg' ? '사거리' : STAT[k][0], `+${v}${STAT[k][1] ? '%' : ''}`, STAT[k][0]]), ...[['adx', '공격력'], ['apx', '주문력']].filter(([k]) => i.st[k]).map(([k, n]) => [n, `×${+(1 + i.st[k] / 100).toFixed(2)}`, `얻는 ${n} ${i.st[k]}% 증가`]), ...(i.st.fix ? [['공격 속도', `${i.st.fix} 고정`]] : []), ...(i.crown ? [['팀 자리', '+1']] : [])].map(([n, v, name]) => `<span class="sb">${si(n, name)}${v}</span>`).join('') + (i.t ? `<span class="sb">${esc(TR[i.t].n)} 특성</span>` : '');
const statList = i => [...Object.entries(i.st).filter(([k]) => STAT[k]).map(([k, v]) => `${STAT[k][0]} +${v}${STAT[k][1] ? '%' : ''}`), ...(i.st.adx ? [`얻는 공격력 +${i.st.adx}%`] : []), ...(i.st.apx ? [`얻는 주문력 +${i.st.apx}%`] : []), ...(i.st.fix ? [`공격 속도 ${i.st.fix} 고정`] : []), ...(i.crown ? ['팀 자리 +1'] : []), ...(i.t ? [`${TR[i.t].n} 특성`] : [])];
const onlyOf = (d, tr, list) => { // '바드만', '고풍 챔피언만 장착할 수 있습니다' → 누가 낄 수 있나
  const n = /([^.<>]*)만 (?:이 아이템을 )?장착할 수 있/.exec(d || '')?.[1].replace(/^\s*이 아이템은 /, '').replace(/ 챔피언$/, '').trim(); if (!n) return null;
  const t = tr.find(t => t.n === n)?.k, c = list.filter(c => c.name === n).map(c => c.key); return t ? {n: n + ' 챔피언', t} : c.length ? {n, c} : null;
};
const mayWear = (o, c, traits) => !o || (o.t ? traits.includes(o.t) : o.c.includes(c));
function build(raw) { // 이상하면 throw → 쓰던 데이터를 그대로 둔다
  if ([...raw.traits, ...raw.champions, ...raw.items].some(x => !/^[\w'-]+$/.test(x.key)) || raw.champions.some(c => !Array.isArray(c.cost) || c.cost.some(n => typeof n !== 'number'))) throw Error('모르는 이름표');
  const traits = raw.traits.map(t => ({k: t.key, n: t.name, s: t.styles.filter(s => s.style !== 'chromatic').map(s => [s.min, s.style]), x: plain(t.desc), d: Object.fromEntries(Object.entries(t.stats || {}).map(([k, v]) => [k, plain(v)])),
    star: Object.values(t.stats || {}).some(v => v.includes('%i:Star%')), z: +(/(\d)개의 팀 슬롯/.exec(t.desc)?.[1] || 1), vary: /게임마다 다른 챔피언/.test(t.desc)}));
  const tr = Object.fromEntries(traits.map(t => [t.k, t])), ik = Object.fromEntries(raw.items.filter(i => i.ingameKey).map(i => [i.ingameKey, i.key]));
  const list = raw.champions.filter(c => c.ingameKey || !c.cost[0]), dup = c => list.some(o => o !== c && o.name === c.name && (o.cost[0] || !c.cost[0]));
  const champs = list.map(c => ({k: c.key, n: c.name + (dup(c) ? `(${AKA[c.key] || tr[c.traits[0]]?.n || c.key})` : ''), c: c.cost[0], t: c.traits.filter(t => tr[t]), r: c.attackRange, rl: c.role, ff: /Tank|Fighter/.test(c.role), g: /Tank/.test(c.role) ? 'T' : /Fighter|Reaper/.test(c.role) ? 'M' : 'R',
    z: c.cost[0] ? Math.max(1, ...c.traits.map(t => tr[t]?.z || 1)) : 0, i: (c.recommendItems || []).map(x => ik[x]).filter(Boolean).slice(0, 5), h: tri(c.health), ad: tri(c.attackDamage), as: +c.attackSpeed || 0, ar: +c.armor || 0, mr: +c.magicalResistance || 0, sk: c.skill?.desc ? {n: plain(c.skill.name), m: [+c.skill.startingMana || 0, +c.skill.skillMana || 0], p: c.skill.desc.split(/(?:<br\s*\/?>\s*)+/).map(skillText).filter(Boolean)} : null,
    u: plain(c.unlock?.desc).replace('요구 사항: ', ''), ul: c.unlock?.level || 0}));
  const ch = Object.fromEntries(champs.map(c => [c.k, c])), want = new Set([...champs.flatMap(c => c.i), ...raw.decks.flatMap(d => d.slots.flatMap(s => s.items || []))]);
  const items = raw.items.map(i => ({k: i.key, n: i.name, y: kindOf(i) || (want.has(i.key) ? 'special' : null), p: ['normal', 'emblem'].includes(kindOf(i)) ? i.compositions : null, t: tr[i.affectedTraitKey] ? i.affectedTraitKey : null, crown: /최대 팀 규모 \+1/.test(i.desc), thief: /슬롯 3개 차지/.test(i.desc), burn: /화상을/.test(i.desc), uniq: /고유 - 중복 적용 불가/.test(i.desc), only: onlyOf(i.desc, traits, raw.champions), ...itemInfo(i)})).filter(i => i.y);
  const it = Object.fromEntries(items.map(i => [i.k, i])), mix = Object.fromEntries(items.filter(i => i.p?.length === 2 && i.p.every(k => it[k])).map(i => [i.p.slice().sort().join(), i.k])); // 재료 둘 → 완성 아이템
  const kit = s => (s.items || []).filter((k, n, l) => it[k] && mayWear(it[k].only, s.champion, ch[s.champion].t) && !(it[k].uniq && l.indexOf(k) < n)); // 못 끼는 아이템이 섞여 오면 뺀다
  const cells2 = l => l.filter(s => ch[s.champion]).map(s => ({p: s.index ?? null, c: s.champion, s: s.star || 1, i: kit(s)})), same = d => JSON.stringify(d.slots.map(s => [s.champion, s.star]).sort());
  const plan = d => { const o = d.plan ? d : RAW.decks.find(o => o.name === d.name && o.plan && same(o) === same(d)); return o ? {kd: o.kind, pr: o.order || null, pl: [o.plan.e, o.plan.m].map(b => ({lv: b.lv, u: cells2(b.slots)})), ls: Object.entries(o.levels || {}).map(([l, s]) => [+l, cells2(s)])} : {kd: d.kind || null, pl: null}; }; // 덱마다 짜서 검사한 초반·중반 배치(tft_plans.py). 바로 받은 데이터에는 없어서 같은 덱의 것을 쓴다
  const mine = raw.season === RAW.season && !raw.decks.some(d => d.own) ? RAW.decks.filter(d => d.own && !raw.decks.some(o => o.name === d.name)) : []; // 코치가 짠 덱(coach-decks.txt). 바로 받은 데이터에는 없으니 앞에 붙인다
  const decks = [...mine, ...raw.decks].map(d => ({n: d.name, own: !!d.own, on: d.own ? (raw.since || RAW.since)?.[d.name] : null, ...plan(d), t: d.tier || d.rank || null, a: (d.augments || []).map(k => raw.augs[k] || RAW.augs[k]).filter(Boolean), f: (d.biases || []).map(k => ch[k]?.n).filter(Boolean),
    u: d.slots.filter(s => ch[s.champion]).map(s => ({p: s.index, c: s.champion, s: s.star || 1, i: kit(s)}))})).filter(d => d.u.length > 3);
  const first = d => d.pl[0].u.map(x => x.c); // 초반 다섯 명이 셋 넘게 겹치는 덱. 증강이 있어야 하는 덱은 갈아탈 수 없으니 뺀다
  for (const d of decks) d.kin = d.pl ? decks.map((o, i) => [i, o !== d && o.pl && (o.t || o.own) ? first(o).filter(c => first(d).includes(c)).length : 0]).filter(x => x[1] > 2).sort((a, b) => b[1] - a[1] || 'SABCD'.indexOf(decks[a[0]].t) - 'SABCD'.indexOf(decks[b[0]].t)).slice(0, 3) : [];
  const ver = {set: /\d+(\.\d+)?/.exec(raw.season)?.[0], patch: /v?([\d.]+[a-z]?)/.exec(raw.ver)?.[1] || '?', got: +raw.got || 0};
  if (champs.length < 40 || items.length < 40 || traits.length < 15 || !ver.set || champs.some(c => !c.n)) throw Error('데이터 모양이 달라짐');
  return {champs, items, traits, decks, ver, ch, it, tr, mix};
}
function use(b) { CHAMPS = b.champs; ITEMS = b.items; TRAITS = b.traits; DECKS = b.decks; VER = b.ver; CH = b.ch; IT = b.it; TR = b.tr; MIX = b.mix; TN = Object.fromEntries(TRAITS.map(t => [t.n, t.k])); }
use(build(RAW));
const byN = (list, n) => list.find(x => x.n === n)?.k;
const KINDS = {normal: '완성', emblem: '상징', artifact: '유물', radiant: '찬란', part: '재료', special: '특수'};
const SHORT = {'적응형 투구':'적투','보석 건틀릿':'보건','푸른 파수꾼':'블루','크라운가드':'크가','용의 발톱':'용발','수호자의 맹세':'수맹','전략가의 왕관':'왕관','전략가의 망토':'망토','전략가의 방패':'방패','거인 학살자':'거학','타격대의 철퇴':'철퇴','밤의 끝자락':'밤끝','정의의 손길':'정손','마법공학 총검':'총검','무한의 대검':'무대','최후의 속삭임':'최속','죽음의 검':'죽검','붉은 덩굴정령':'레드','정령의 형상':'정형','크라켄의 분노':'크켄','굳건한 심장':'굳심','태양불꽃 망토':'태불','도적의 장갑':'도장','거인의 결의':'거결','B.F. 대검':'대검','쇠사슬 조끼':'조끼','거인의 허리띠':'벨트','쓸데없이 큰 지팡이':'지팡이','뒤집개':'뒤집개','프라이팬':'프라이팬','음전자 망토':'음전','연습용 장갑':'장갑','여신의 눈물':'눈물'};
const short = i => { const n = i.n.replace(/^찬란한 /, ''); return SHORT[n] || n.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2); };
const stars = n => '★'.repeat(n);

const tierWord = d => d.own ? `코치 ${d.t}등급` : d.t ? `롤체지지 ${d.t}등급` : '특정 증강이 있을 때 가는 덱';
const badge = d => d.t ? `<b class="t${esc(d.t)}">${esc(d.t)}</b>${d.own ? '<i class="own">코치</i>' : ''}` : '<b class="tx2">증강</b>';
const guard = l => { // 앞줄이 적은 초반: 딜러가 선 쪽(7번이면 1열 5번, 1번이면 1열 4번)에 메인 탱커를 세워 적이 딜러로 새지 않게 (positioning.md 6-9)
  const g = x => CH[x.c].g, row = p => Math.floor(p / 7), much = (a, b) => b.i.length - a.i.length || (g(b) === 'T') - (g(a) === 'T') || b.s * CH[b.c].c - a.s * CH[a.c].c;
  const d = l.filter(x => g(x) !== 'T').sort((a, b) => b.i.length - a.i.length || (g(b) === 'R') - (g(a) === 'R') || b.s * CH[b.c].c - a.s * CH[a.c].c)[0], t = l.filter(x => g(x) !== 'R' && x !== d && row(x.p) < 2).sort(much)[0];
  if (!d || !t || g(d) !== 'R' || row(d.p) < 2) return l;
  const to = d.p % 7 > 3 ? 4 : 3, at = l.find(x => x.p === to); if (at && at !== t) at.p = t.p; t.p = to; return l;
};
const lineup = (l, early, fin) => { // 초반·중반 자리. 최종 자리를 살리되, 탱커와 근접이 딜러 앞에 서게 한다. 중반에 앞줄이 셋 넘으면 최종 자리 그대로
  const row = p => Math.floor(p / 7), out = [], taken = p => out.some(y => y.p === p), g = x => CH[x.c].g, put = (x, p) => out.push({...x, p});
  const lead = x => x.i.length && (g(x) === 'M' || (x.i.length > 1 && fin.some(y => y.c === x.c && y.s > 2 && y.i.length > 1))); // 딜을 맡아서 뒤에 서도 되는 챔피언
  const front = x => { const c = x.p === null ? 3 : x.p % 7, p = FRONT.slice().sort((a, b) => Math.abs(a - c) - Math.abs(b - c)).find(p => !taken(p)) ?? freeCell(CH[x.c], taken); put(x, p); };
  const wall = () => out.filter(x => g(x) !== 'R' && row(x.p) < 2).length, wait = [];
  for (const x of l) if (x.p !== null && !taken(x.p) && (g(x) === 'R' ? row(x.p) > 1 : row(x.p) < 2 || lead(x))) put(x, x.p); else wait.push(x);
  for (const x of wait.filter(x => x.p === null || g(x) === 'R')) if (g(x) === 'R') put(x, freeCell(CH[x.c], taken)); else front(x);
  for (const x of wait.filter(x => x.p !== null && g(x) !== 'R').sort((a, b) => b.i.length - a.i.length || row(a.p) - row(b.p))) { // 최종에서는 뒤에 서는 탱커와 근접
    const keepIt = !taken(x.p) && (g(x) === 'T' && row(x.p) === 2 ? wall() > 0 : !early && wall() > 2); if (keepIt) put(x, x.p); else front(x);
  }
  return early ? guard(out) : out;
};
const tame = (u, roll, lv, early) => { // 그 시점에 나올 만한 별 수로 낮춘다. tft_plans.py 의 stars() 와 같은 한도: [2성 이상 인원, 코스트별 2성, 3성]
  const [all, two, three] = early ? [3, {2: 1, 3: 0}, 0] : !roll ? [4, {2: 2, 3: 1}, 0] : roll === 1 ? [5, {2: 2, 3: 1}, 2] : roll === 2 ? [5, {3: 1}, 1] : lv > 6 ? [5, {2: 2, 3: 2}, 0] : [4, {2: 2, 3: 1}, 0], n = {}; let used = 0, top = 0;
  for (const x of u.slice().sort((a, b) => b.s - a.s || b.i.length - a.i.length || CH[a.c].c - CH[b.c].c)) {
    const c = CH[x.c].c; if (x.s > 2 && top < three) { top++; used++; continue; }
    if (x.s > 1 && used < all && (n[c] || 0) < (two[c] ?? 9)) { x.s = 2; n[c] = (n[c] || 0) + 1; used++; } else x.s = 1;
  }
  return u;
};
const seat = l => { const u = l.filter(x => x.p !== null).map(x => ({...x})); for (const x of l) if (x.p === null) u.push({...x, p: freeCell(CH[x.c], q => u.some(y => y.p === q))}); return u; }; // 자리가 안 정해진 챔피언은 역할에 맞는 빈칸에
const style = (u, lv) => { const r = u.filter(x => x.s > 2 && x.i.length > 1 && CH[x.c].c < 4).map(x => CH[x.c].c), m = Math.min(...r); return r.length ? `${m === 1 && r.includes(2) ? '1·2' : m}코 리롤` : lv > 8 ? '빠른 9' : '빠른 8'; }; // 아이템을 든 3성이 있으면 그중 가장 싼 코스트의 리롤 덱
const prio = d => { // 누구 3신기부터 맞추나. deck-plans.txt 의 "순" 줄을 따르고, 아직 안 적은 새 덱은 주력 딜러 → 주력 탱커 → 나머지(5·7코는 뒤로)
  const l = best(d.u).filter(x => x.i.length > 2); if (d.pr) return d.pr.map(k => l.find(x => x.c === k)).filter(Boolean);
  const roll = l.some(x => x.s > 2), v = x => (CH[x.c].c > 4 ? 4 : 0) + (roll && x.s < 3 ? 2 : 0) + (CH[x.c].g === 'T' ? 1 : 0) - (d.n.includes(CH[x.c].n.split('(')[0]) ? 1.5 : 0); l.sort((a, b) => v(a) - v(b));
  const a = l.find(x => CH[x.c].g !== 'T') || l[0], b = l.find(x => x !== a && CH[x.c].g === 'T'); return [a, b, ...l.filter(x => x !== a && x !== b)].filter(Boolean);
};
const boardsOf = (d, lv) => d.ls?.length ? Object.fromEntries(d.ls.map(([l, u]) => [l, l > lv ? seat([...d.u, ...u]) : lineup(u, l < 6, d.u)])) : null; // 레벨별 판(tft_plans.py 의 levels). 최종보다 높은 레벨은 최종 배치에 더 넣는다
const fromDeck = d => { const lv = d.u.reduce((a, x) => a + CH[x.c].z - x.i.filter(k => IT[k].crown).length, 0), k = d.kd || style(d.u, lv); return {name: d.n, lv, u: d.u, w: 2, st: d.pl ? [...d.pl.map((b, i) => ({lv: b.lv, u: lineup(b.u, !i, d.u)})), null] : null, by: d.pl && boardsOf(d, lv), m: d.pl && [...d.pl.map(b => b.lv), lv], note: {w: `${tierWord(d)}, ${k}${/리롤/.test(k) ? '' : '레벨'}`, a: d.a, f: d.f}}; };

// 저장된 값·붙여 넣은 값은 아는 것만 받는다
const units = u => { const seen = new Set(); return (Array.isArray(u) ? u : []).filter(x => CH[x?.c] && Number.isInteger(x.p) && x.p >= 0 && x.p < 28 && !seen.has(x.p) && seen.add(x.p))
  .map(x => ({p: x.p, c: x.c, s: Math.min(4, Math.max(1, x.s | 0)), i: (Array.isArray(x.i) ? x.i : []).filter(k => IT[k]).slice(0, 3)})); }, level = n => Math.min(11, Math.max(1, n | 0 || 8));
const clean = b => { // m: 초반·중반·최종의 레벨, by: 지금 안 보는 나머지 레벨의 판(추천 덱에서 시작했을 때만). w: 지금 보는 시기(0 초반, 1 중반, 2 최종). u와 lv는 늘 지금 시기의 것이고, 나머지 시기는 st에 있다(null은 아직 안 연 시기)
  const w = [0, 1, 2].includes(b?.w) ? b.w : 2, m = Array.isArray(b?.m) && b.m.length === 3 && b.m.every((n, i) => Number.isInteger(n) && n > 0 && n < 12 && (!i || n > b.m[i - 1])) ? b.m.slice() : null;
  return {m, by: m && b.by && typeof b.by === 'object' ? Object.fromEntries(Object.entries(b.by).filter(([l]) => +l > 0 && +l < 12).map(([l, u]) => [+l, units(u)])) : null, w, st: [0, 1, 2].map(i => i !== w && b?.st?.[i]?.u ? {lv: level(b.st[i].lv), u: units(b.st[i].u)} : null), name: String(b?.name ?? '').slice(0, 40), lv: level(b?.lv), id: typeof b?.id === 'string' ? b.id : null, set: typeof b?.set === 'string' ? b.set : VER.set,
    note: b?.note ? {w: String(b.note.w ?? '').slice(0, 60), ...Object.fromEntries(['a', 'f'].map(k => [k, (Array.isArray(b.note[k]) ? b.note[k] : []).slice(0, 5).map(x => String(x).slice(0, 40))]))} : null,
    u: units(b?.u)};
};
const copyOf = b => JSON.parse(JSON.stringify(b));
let S = clean({lv: 8, u: []}), past = [], next = [], sel = null, moving = false, tab = 'D', cost = 0, kind = 'normal', openT = null, saved = [], db = null, dead = null, hl = null, spawn = null, from = null, naming = false;
const at = p => S.u.find(x => x.p === p);

let mt;
const say = t => { $('msg').textContent = t; $('msg').classList.add('on'); clearTimeout(mt); mt = setTimeout(() => $('msg').classList.remove('on'), 2600); };
const remember = (b = copyOf(S), end) => { if (end) b.end = 1; past.push(b); if (past.length > 80) past.shift(); next = []; naming = false; }; // 바꾸기 전 모습을 남긴다. end: 여기서 다른 배치로 넘어갔다
const edit = (fn, end) => { const b = copyOf(S); if (fn() === false) { S = b; return; } remember(b, end); draw(); };
const load = (b, id = null) => { remember(copyOf(S), true); S = clean({...copyOf(b), id}); sel = null; moving = false; hl = null; draw('load'); };

// ---- 계산 ----
const traitsOf = x => [...new Set([...CH[x.c].t, ...x.i.map(k => IT[k].t).filter(Boolean)])];
const best = list => { const m = new Map(); for (const x of list) { const o = m.get(x.c); if (!o) m.set(x.c, {...x, i: [...x.i]}); else { o.s = Math.max(o.s, x.s); o.i.push(...x.i); } } return [...m.values()]; };
function calcTraits(units) {
  const n = {};
  for (const x of best(units)) for (const t of traitsOf(x)) n[t] = (n[t] || 0) + (TR[t]?.star ? x.s : 1); // K/DA는 별 레벨 합
  return Object.entries(n).filter(([t]) => TR[t]?.s.length).map(([k, c]) => {
    const st = TR[k].s, on = st.filter(a => a[0] <= c).at(-1);
    return {k, c, st, on, solo: st.length === 1 && st[0][0] === 1};
  }).sort((a, b) => !!b.on - !!a.on || a.solo - b.solo || ['bronze', 'silver', 'gold'].indexOf(b.on?.[1]) - ['bronze', 'silver', 'gold'].indexOf(a.on?.[1]) || b.c - a.c);
}
// 해금 조건 글을 읽어 판만 보고 셀 수 있으면 [지금, 필요, 단위]. 글이 아는 꼴과 딱 맞을 때만 센다. 자기 자신은 빼고 센다
const full = x => x.i.filter(k => IT[k].y !== 'part').length;
const RULES = [
  [/^서로 다른 (.+?) (?:챔피언|유닛) (\d+)명$/, 'T', (o, m) => [best(o).filter(m.has).length, +m[2], '명']],
  [/^서로 다른 (.+?)(?: 챔피언| 유닛)? 별 레벨 총합 (\d+)$/, 'T', (o, m) => [best(o).filter(m.has).reduce((a, x) => a + x.s, 0), +m[2], '별']],
  [/^(.+) 챔피언에게 장착한 아이템 (\d+)개$/, 'T', (o, m) => [o.filter(m.has).reduce((a, x) => a + full(x), 0), +m[2], '개']],
  [/^(.+) 챔피언에게 아이템 (\d+)개 장착$/, 'T', (o, m) => [Math.max(0, ...o.filter(m.has).map(full)), +m[2], '개']],
  [/^아이템 (\d+)개를 장착한 (.+) 챔피언$/, 'T2', (o, m) => [Math.max(0, ...o.filter(m.has).map(full)), +m[1], '개']],
  [/^(.+)$/, 'C', (o, m) => { const k = /^(?:아이템 (\d+)개를 장착한 )?(\d)성 (.+)$/.exec(m[1]), l = o.filter(m.has); return k[1] ? [+l.some(x => x.s >= +k[2] && full(x) >= +k[1]), 1, ''] : [Math.max(0, ...l.map(x => x.s)), +k[2], '성']; }],
  [/^고유 특성이 아닌 특성 (\d+)개 이상 활성화$/, '', (o, m) => [calcTraits(o).filter(t => t.on && !t.solo).length, +m[1], '개']]
];
const slow = c => c.c > 3 && c.u && !unlock(c, []) && !c.u.includes('장착'); // 판만 채워서는 안 되고 전투를 여러 번 치러야 풀리는 해금 (오공, 쓰레쉬 등)
const words2 = s => s.split(/, | 또는 /).map(x => x.trim());
function unlock(c, o) {
  let s = c.u.replace(/^.*해금되지 않은 상태에서 /, ''); if (c.ul) s = s.replace(new RegExp(`\\s*\\+\\s*${c.ul}레벨$`), '');
  for (const [re, who, f] of RULES) {
    const m = re.exec(s); if (!m) continue;
    if (who[0] === 'T') { const ks = words2(m[who === 'T2' ? 2 : 1]).map(n => TN[n]); if (ks.some(k => !k)) continue; m.has = x => CH[x.c].t.some(t => ks.includes(t)); }
    if (who === 'C') { const k = /^(?:아이템 \d+개를 장착한 )?\d성 (.+)$/.exec(s), ks = k && words2(k[1]).map(n => byN(CHAMPS, n)); if (!ks || ks.some(k => !k)) continue; m.has = x => ks.includes(x.c); }
    return f(o, m);
  }
  return null;
}
const size = x => CH[x.c].z; // 소환물 0, 내셔 남작은 자리 2칸
const over = (u, lv) => u.reduce((a, x) => a + size(x) - x.i.filter(k => IT[k].crown).length, 0) > lv; // 그 레벨에 놓을 수 있는 인원을 넘었는지
const counted = () => S.u.reduce((a, x) => a + size(x), 0);
const limit = () => S.lv + S.u.flatMap(x => x.i).filter(k => IT[k].crown).length;

// ---- 초반, 중반, 최종 ----
const STG = ['초반', '중반', '후반'], filled = () => S.u.length > 0 || S.st.some(b => b?.u.length);
const climb = (b, L) => { // 추천 덱에서 레벨을 옮긴다. 고친 것은 레벨마다 남는다
  const all = {...b.by, [b.lv]: b.u}, m = b.m, w = L <= m[0] ? 0 : L < m[2] ? 1 : 2; b.st.forEach((s, i) => { if (s && i !== b.w) all[m[i]] = s.u; });
  const u = all[L] || copyOf(b.u), st = m.map((l, i) => i !== w && all[l] ? {lv: l, u: all[l]} : null); delete all[L]; st.forEach((s, i) => { if (s) delete all[m[i]]; });
  return {...b, w, lv: L, u, st, by: all};
};
const goLevel = L => { remember(); const c = sel === null ? null : at(sel)?.c; S = climb(S, L); sel = S.u.find(x => x.c === c)?.p ?? null; moving = false; hl = null; draw('level'); keep(); };
const settle = b => { if (b.by && b.lv !== b.m[2]) { const f = climb(b, b.m[2]); return f.u.length ? f : b; } const f = b.w !== 2 && b.st[2]; if (!f || !f.u.length) return b; const st = [...b.st]; st[b.w] = {lv: b.lv, u: b.u}; st[2] = null; return {...b, w: 2, lv: f.lv, u: f.u, st}; }; // 저장할 때는 최종 배치를 앞에 둔다
function draft(n) { // 처음 여는 시기의 초안. 최종 배치에서 그때 있을 법한 챔피언을 고르고, 모자란 자리는 특성이 맞는 싼 챔피언으로 채운다
  const get = i => i === S.w ? S : S.st[i], fin = n < 2 && get(2)?.u.length ? get(2) : null;
  if (!fin) { const o = [1, 0, 2].map(i => i !== n && get(i)).find(b => b && b.u.length); return {lv: [5, 7, 8][n], u: o ? copyOf(o.u) : []}; }
  const all = best(fin.u).filter(x => CH[x.c].c && size(x)), full3 = all.filter(x => x.s > 2 && x.i.length > 1 && CH[x.c].c < 4).map(x => CH[x.c].c), roll = full3.length ? Math.min(...full3) : 0; // 몇 코 리롤인지. 0이면 빨리 레벨업하는 덱
  const lv = n ? Math.min(roll === 1 ? 6 : 7, Math.max(2, fin.lv - 1)) : Math.min(5, Math.max(1, fin.lv - 2)), cap = n && lv > 6 ? 4 : 3, most = {3: n ? 9 : 2, 4: 2}, fee = n ? [0, 0, 0, 0, 1] : [0, 0, 0, 1], low = {bronze: 2, silver: 3, gold: 4};
  const star = (c, s = 2) => n && s > 2 && roll && roll < 3 && c.c <= (lv > 6 ? 2 : 1) ? 3 : Math.min(s, c.c <= (n && lv > 6 ? 3 : 2) ? 2 : 1); // 1·2코 리롤은 3성을 찍고 레벨을 올린다
  const val = u => calcTraits(u).filter(t => t.on && !t.solo).reduce((a, t) => a + (low[t.on[1]] || 2), 0), room4 = (u, c) => u.filter(x => CH[x.c].c === c.c).length < (most[c.c] || 9) && !(!roll && c.c === 4 && !c.u && u.some(x => CH[x.c].c === 4 && !CH[x.c].u)); // 정해 둔 4코 여럿이 7레벨에 다 나오는 일은 드물다
  const can = all.filter(x => CH[x.c].c <= cap && (n || !CH[x.c].u) && !slow(CH[x.c])).map(x => ({p: x.p, c: x.c, s: star(CH[x.c], x.s), i: fin.u.find(y => y.p === x.p).i.filter(k => IT[k].y === 'normal' || (n && IT[k].y === 'emblem'))})).slice(0, 12);
  const short0 = (x, u) => { const r = unlock(CH[x.c], u.filter(y => y !== x)); return (CH[x.c].ul || 0) > lv || (r && r[0] < r[1]); }; // 이 판으로는 해금이 안 되는 챔피언
  let top = {v: -1, u: []}; (function go(i, u, room) {
    if (!room || i === can.length) { const v = u.reduce((a, x) => a + 3 - fee[CH[x.c].c] - (CH[x.c].u ? short0(x, u) ? 9 : 1 : 0) + (x.i.length > 2 ? .5 : 0) + (x.s > 2 ? 3 : 0), 0) + val(u); if (v > top.v) top = {v, u}; return; }
    if (size(can[i]) <= room && room4(u, CH[can[i].c])) go(i + 1, [...u, can[i]], room - size(can[i])); go(i + 1, u, room);
  })(0, [], lv);
  const u = top.u, aim = new Set(all.flatMap(x => CH[x.c].t)), pool = CHAMPS.filter(c => c.c && c.c <= 3 && !c.u && c.z === 1), fits = c => room4(u, c);
  for (let room = lv - u.reduce((a, x) => a + size(x), 0); room > 0; room--) { // 하나씩, 켜지는 특성이 가장 많아지는 챔피언
    const mine = u.flatMap(x => CH[x.c].t), tank = u.filter(x => CH[x.c].g === 'T').length, back = u.filter(x => CH[x.c].g === 'R').length;
    const [k] = pool.filter(c => fits(c) && !u.some(x => CH[x.c].n.split('(')[0] === c.n.split('(')[0])).map(c => [c, val([...u, {c: c.k, s: star(c), i: []}]) + c.t.reduce((a, t) => a + (mine.includes(t) ? .6 : 0) + (aim.has(t) ? .5 : 0), 0) - [0, 0, .1, n ? .2 : .9][c.c] + (c.g === 'T' ? tank < lv / 2 - .5 : c.g === 'R' && back < 2 ? 1 : 0) * .8]).sort((a, b) => b[1] - a[1])[0] || [];
    if (!k) break; const p = freeCell(k, q => u.some(x => x.p === q)); if (p === undefined) break; u.push({p, c: k.k, s: star(k), i: []});
  }
  let left = n ? 6 : 3; for (const x of u.sort((a, b) => b.i.length - a.i.length || (CH[a.c].g === 'T') - (CH[b.c].g === 'T'))) { x.i = x.i.slice(0, left); left -= x.i.length; } // 그때까지 모일 만한 아이템 수
  for (const x of all.filter(x => !u.some(y => y.c === x.c)).map(x => ({c: x.c, i: fin.u.find(y => y.p === x.p).i.filter(k => IT[k].y === 'normal')})).sort((a, b) => b.i.length - a.i.length || (CH[a.c].g === 'T') - (CH[b.c].g === 'T'))) { // 아직 없는 주력의 아이템은 역할이 같은 챔피언이 맡아 둔다
    if (left <= 0 || !x.i.length) break; const c = CH[x.c], to = u.filter(y => !y.i.length && CH[y.c].g === c.g && (c.g === 'T' || CH[y.c].rl.slice(0, 2) === c.rl.slice(0, 2))).sort((a, b) => b.s - a.s || CH[b.c].c - CH[a.c].c)[0];
    if (to) { to.i = x.i.slice(0, left); left -= to.i.length; }
  }
  return {lv, u: lineup(tame(u, roll, lv, !n), !n, fin.u)};
}
function path() { // 언제 레벨을 올리고 리롤하는지 한 줄. 초반은 중반까지, 중반은 최종까지 가는 길 (근거: economy-leveling.md 4절)
  const fin = S.st[2], mid = S.by && S.lv !== S.m[1] ? {lv: S.m[1], u: S.st[1]?.u || S.by[S.m[1]] || []} : S.w ? S : S.st[1], late = S.by ? S.lv >= S.m[1] : S.w; if (S.w > 1 || !fin?.u.length || fin.lv < 7) return '';
  const u = best(fin.u).filter(x => CH[x.c].c), kind = /[\d·]+코 리롤|빠른 [89]/.exec(S.note?.w)?.[0] || style(fin.u, fin.lv), first = x => CH[x.c].n.split('(')[0], named = x => S.name.includes(first(x)), nm = (l, n = 3) => l.sort((a, b) => named(b) - named(a) || b.i.length - a.i.length || CH[b.c].c - CH[a.c].c).slice(0, n).map(first).join('·'); // 덱 이름에 든 챔피언부터
  const three = (...c) => nm(u.filter(x => x.s > 2 && c.includes(CH[x.c].c))), big = ok => { const l = u.filter(x => ok(CH[x.c].c) && x.i.length > 1).sort((a, b) => named(b) - named(a) || b.i.length - a.i.length), a = l.find(x => CH[x.c].g !== 'T') || l[0], b = l.find(x => x !== a && named(x)) || l.find(x => x !== a && CH[x.c].g === 'T') || l.find(x => x !== a); return [a, b].filter(Boolean).map(first).join('·') || nm(u.filter(x => CH[x.c].c > 3), 2); }, more = nm(u.filter(x => CH[x.c].c > 3 && !mid?.u.some(y => y.c === x.c)), 2), add = more && ['', more + ' 추가'], L = fin.lv + '레벨';
  const done = (mid?.u || []).filter(x => x.s > 2).map(x => x.c), got = (...c) => nm(u.filter(x => done.includes(x.c) && c.includes(CH[x.c].c))) || three(...c), rest = (...c) => nm(u.filter(x => x.s > 2 && c.includes(CH[x.c].c) && !done.includes(x.c))); // 중반까지 3성인 주력, 그 뒤에 찍을 주력
  const open = late ? [...new Map([...u, ...best(mid.u)].map(x => [x.c, x])).values()].filter(x => { const c = CH[x.c], r = c.ul === 7 && mid.lv > 6 && unlock(c, mid.u.filter(y => y.c !== x.c)); return r ? r[0] >= r[1] : r === null && mid.u.some(y => y.c === x.c); }) : []; // 이 판으로 해금되는 챔피언
  const steps = {
    '1코 리롤': [[['3-1', '32골드까지 리롤'], ['3-5', got(1) + ' 3성까지 리롤'], ['', '6레벨']], [['', L + '까지 올리기'], add]],
    '1·2코 리롤': [[['2-5', '5레벨'], ['', got(1) + ' 3성까지 리롤'], ['', '6레벨']], [rest(1, 2) && ['', rest(1, 2) + ' 3성까지 리롤'], ['', L], add]],
    '2코 리롤': [[['3-2', '6레벨'], ['', '50골드 위로만 리롤해서 ' + got(1, 2) + ' 3성'], ['4-5', '7레벨']], [rest(1, 2) && ['', rest(1, 2) + ' 3성까지 리롤'], ['5-2', '8레벨'], fin.lv > 8 && ['', L], add]],
    '3코 리롤': fin.lv < 8 ? [[['2-5', '5레벨'], ['3-2', '6레벨']], [['4-1', '7레벨'], ['', three(3) + ' 3성까지 리롤']]] : [[['2-5', '5레벨'], ['3-2', '6레벨'], ['4-1', '7레벨']], [['', three(3) + ' 3성까지 리롤'], ['', L], add]],
    '빠른 8': [[['2-5', '5레벨'], ['3-2', '6레벨'], ['3-5', '7레벨']], [['4-2', '8레벨'], ['', big(c => c === 4) + ' 2성까지 리롤'], fin.lv > 8 && ['', L]]],
    '빠른 9': [[['2-5', '5레벨'], ['3-2', '6레벨'], ['3-5', '7레벨']], [['4-2', '8레벨'], ['5-2', '9레벨'], ['', big(c => c > 4) + ' 찾기']]],
  }[kind];
  const todo = steps?.[+!!late].filter(Boolean) || []; if (S.by) todo.splice(0, todo.findLastIndex(([, t]) => +/^(\d+)레벨/.exec(t)?.[1] <= S.lv) + 1); // 이미 지난 레벨은 뺀다
  return todo.length ? `<div class="path">${[open.length && ['', nm(open) + ' 해금'], ...todo].filter(Boolean).map(([r, t]) => `<span>${r ? `<b>${r}</b> ` : ''}${esc(t)}</span>`).join('<i aria-hidden="true"></i>')}</div>` : '';
}
function stage(n) {
  if (S.by) { if (S.lv !== S.m[n]) goLevel(S.m[n]); return; }
  if (n === S.w) return; const c = sel === null ? null : at(sel)?.c, made = !S.st[n], b = S.st[n] || draft(n); remember();
  S.st[S.w] = {lv: S.lv, u: S.u}; S.st[n] = null; S.w = n; S.lv = b.lv; S.u = b.u; sel = S.u.find(x => x.c === c)?.p ?? null; moving = false; hl = null; draw('load');
  if (made && b.u.length) say(n < 2 ? `${STG[n]} 초안을 만들었어요` : '지금까지 짠 배치를 가져왔어요');
}

// ---- 동작 ----
const FRONT = [3, 2, 4, 1, 5, 0, 6], BACK = [6, 0, 5, 1, 4, 2, 3];
const eun = w => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c < 11172 && c % 28 ? '은' : '는'); };
const freeCell = (c, used = at) => (c.g === 'R' ? [3, 2, 1, 0].flatMap(r => BACK.map(x => r * 7 + x)) : [0, 1, 2, 3].flatMap(r => FRONT.map(x => r * 7 + x))).find(p => !used(p));
function place(k, p = sel !== null && !at(sel) ? sel : freeCell(CH[k])) {
  if (p === undefined) return say('빈칸이 없어요');
  const u = S.u.filter(x => x.p !== p); if (CH[k].z && over(u.concat({c: k, i: []}), S.lv)) return say(`${CH[k].z > 1 ? `${eun(CH[k].n)} 자리 ${CH[k].z}칸이 필요해요` : `지금은 ${limit()}명까지예요`}. ${S.lv > 10 ? '' : '레벨을 올리거나 '}챔피언을 빼 주세요`); // 게임처럼 레벨보다 많이는 못 올린다
  edit(() => { S.u = S.u.filter(x => x.p !== p); S.u.push({p, c: k, s: CH[k].c ? 2 : 1, i: []}); sel = p; });
}
const deny = (x, i, rest = x.i) => { // 끼울 수 없는 까닭
  if (!mayWear(i.only, x.c, traitsOf(x))) return `${i.only.n}만 낄 수 있어요`;
  if (i.uniq && rest.includes(i.k)) return '한 챔피언에게 두 개는 끼울 수 없어요';
  if (i.thief ? rest.length : rest.some(j => IT[j].thief)) return '도적의 장갑은 아이템 칸 3개를 다 써요';
  if (rest.length > 2) return '아이템은 3개까지예요';
  if (i.t && traitsOf({c: x.c, i: rest}).includes(i.t)) return `${CH[x.c].n}에게는 이미 ${TR[i.t].n} 특성이 있어요`;
};
let giving = false; // 끼우는 중이면 끼우는 소리는 give가 낸다
function give(k, p = sel) {
  const x = p === null ? null : at(p), i = IT[k];
  if (!x) return say('아이템을 줄 챔피언을 먼저 골라 주세요');
  if (!CH[x.c].c) return say('소환물에는 아이템을 줄 수 없어요');
  const n = i.y === 'part' ? x.i.findIndex(j => IT[j].y === 'part' && MIX[[j, k].sort().join()]) : -1; // 재료 둘이 만나면 합쳐진다
  const with2 = n < 0 ? null : x.i[n], made = with2 ? MIX[[with2, k].sort().join()] : k, m = IT[made], no = deny(x, m, with2 ? x.i.filter((_, j) => j !== n) : x.i);
  if (no) return say(with2 ? `${m.n}: ${no}` : no);
  giving = true; edit(() => { const l = at(p).i; if (with2) l[n] = made; else l.push(k); sel = p; }); giving = false;
  const wait = from && !calm.matches ? 400 : 0; fly(k, p); equip(made, p, wait, with2 && [with2, k], with2 ? n : undefined); 
  const lead = with2 && !calm.matches ? 240 : 0, snd = {pan: SND.pan(p)}; SND.hit(with2 ? 'mix' : 'item', wait + (lead && lead + 6), {...snd, g: with2 ? .95 : .72}); SND.gear(made, baseOf(made), wait + lead, {...snd, big: m.y === 'radiant', one: calm.matches || !FX.on()}); // 끼우는 소리 뒤에 그 아이템 장면에 맞춘 소리
  const up = m.crown ? `팀 자리가 하나 늘어서 ${limit()}명까지 놓을 수 있어요` : ''; if (with2) say(`${IT[with2].n} + ${i.n} = ${m.n}${up ? '. ' + up : ''}`); else if (up) say(up);
}
function move(a, b) { if (a === b) return; edit(() => { const x = at(a), y = at(b); x.p = b; if (y) y.p = a; sel = b; }); }
const drop = p => edit(() => { S.u = S.u.filter(x => x.p !== p); sel = null; });

// 아이템까지 더한 스탯. 체력은 (기본 + 더하기) × 최대 체력 %, 공격력과 공격 속도는 기본 × %, 주문력은 100에서 시작한다. 특성 효과는 넣지 않는다
function calc(x) {
  const c = CH[x.c], s = {}, add = o => { for (const k in o) if (typeof o[k] === 'number' && k !== 'fix') s[k] = (s[k] || 0) + o[k]; }; let fix = 0;
  for (const k of x.i) { const st = IT[k].st; add(st); add(c.ff ? st.front : st.rest); if (st.fix) fix = st.fix; }
  const ad = (s.ad || 0) * (1 + (s.adx || 0) / 100), ap = (s.ap || 0) * (1 + (s.apx || 0) / 100), hp = v => (v + (s.hp || 0)) * (1 + (s.hpp || 0) / 100);
  return {ad: 1 + ad / 100, ap: 1 + ap / 100, h: c.h?.map(v => Math.round(hp(v))), a: c.ad?.map(v => Math.round(v * (1 + ad / 100))),
    l: [['주문력', 100 + ap, 100], ['공격 속도', fix || c.as * (1 + (s.as || 0) / 100), c.as, 2], ['방어력', c.ar + (s.ar || 0), c.ar], ['마법 저항력', c.mr + (s.mr || 0), c.mr], ['치명타 확률', 25 + (s.cr || 0), 25, 0, '%'], ['사거리', c.r + (s.rg || 0), c.r],
      ...(s.pr > 1 ? [['치명타 피해', 140 + (s.pr - 1) * 10, 140, 0, '%']] : []), ...[['마나 재생', s.mn, ''], ['모든 피해 흡혈', s.sv, '%'], ['피해 증폭', s.da, '%'], ['내구력', s.dr, '%']].filter(r => r[1]).map(([n, v, u]) => [n, v, 0, 0, u, '+'])]};
}

// ---- 그림 ---- (한 장에 모아 둔 그림에서 자리만 바꿔 보여준다. 그림이 없는 새 챔피언은 글자로 나온다)
const PIC = {};
if (typeof PICS === 'object') { const css = document.createElement('style'); for (const k of ['c', 'i']) { const s = PICS[k]; PIC[k] = Object.fromEntries(s.keys.map((x, n) => [x, `${(n % s.cols) / (s.cols - 1) * 100}% ${(n / s.cols | 0) / Math.max(1, s.rows - 1) * 100}%`])); css.textContent += `.p${k}{--src:url("${s.src}");background-image:var(--p${k},var(--src));background-size:${s.cols * 100}% ${s.rows * 100}%}`; } css.textContent += '.fc .pc{background-image:var(--pc2,var(--src))}.faces .pc{background-image:var(--pc1,var(--src))}'; document.head.append(css); }
const cut = {}; // 브라우저가 큰 그림을 거칠게 줄이지 않도록, 화면에 보이는 크기로 곱게 줄인 그림표를 만들어 갈아 끼운다
async function crisp() {
  if (typeof PICS !== 'object') return; const d = Math.min(3, devicePixelRatio || 1);
  for (const [v, k, px] of [['--pc', 'c', $('board').offsetWidth * .1333 * 1.1547 * .826], ['--pc1', 'c', 33], ['--pc2', 'c', 54], ['--pi', 'i', 40]]) {
    const n = Math.round(px * d), o = cut[v]; if (n < 8 || (o && Math.abs(o.n - n) < n * .06)) continue; cut[v] = {n};
    try {
      const s = PICS[k], im = cut[k] ||= await (async () => { const i = new Image(); i.src = /^data:/.test(s.src) ? s.src : URL.createObjectURL(await (await fetch(s.src)).blob()); await i.decode(); return i; })(), w = im.naturalWidth / s.cols, c = document.createElement('canvas'); c.width = n * s.cols; c.height = n * s.rows;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; for (let i = 0; i < s.keys.length; i++) { const x = i % s.cols, y = i / s.cols | 0; g.drawImage(im, x * w, y * w, w, w, x * n, y * n, n, n); }
      const url = URL.createObjectURL(await new Promise(r => c.toBlob(r))), t = new Image(); t.src = url; await t.decode(); if (cut[v].n !== n) { URL.revokeObjectURL(url); continue; }
      document.documentElement.style.setProperty(v, `url("${url}")`); cut[v].url = url; if (o?.url) setTimeout(() => URL.revokeObjectURL(o.url), 1000);
    } catch { return; } // 못 만들면 원래 그림을 그대로 쓴다
  }
}
const pic = (k, key, cls = '') => PIC[k]?.[key] ? `<span class="p${k} ${cls}" style="background-position:${PIC[k][key]}"></span>` : '';
const face = k => `<em class="fc" style="--c:var(--c${CH[k].c})"><i>${pic('c', k) || esc(CH[k].n[0])}</i></em>`; // 비용 색 테두리를 두른 얼굴
const sym = t => { const s = typeof PICS === 'object' && PICS.t?.[t.k]; return s ? `<svg viewBox="0 0 56 56" aria-hidden="true">${s.map(d => d[0] === '!' ? `<path fill-rule="evenodd" d="${d.slice(1)}"/>` : `<path d="${d}"/>`).join('')}</svg>` : esc(t.n[0]); }; // 특성 그림(없으면 첫 글자)
const faces = u => `<span class="faces" aria-label="${u.map(x => esc(CH[x.c].n)).join(', ')}">${u.map(x => face(x.c)).join('')}</span>`;
const ib = (k, i) => `<button class="ib" data-give="${k}" data-si="${k}" aria-label="${esc(IT[k].n)}" style="--i:${Math.min(i, 24)}">${icon(k)}<small>${esc(IT[k].n)}</small></button>`; // 그림만 있는 아이템 단추. 휴대폰에서는 이름도 보인다
const icon = (k, cls = '') => pic('i', k, 'ic0 ' + cls) || `<span class="ic0 no ${cls}">${esc(short(IT[k]))}</span>`;

// ---- 움직임 ----
// 기본은 켜짐이고 머리글의 버튼으로 끈다
const calm = {matches: (() => { try { return localStorage.getItem('tftb.still') === '1'; } catch { return false; } })()}, OUT = 'cubic-bezier(.22,1,.36,1)', POP = 'cubic-bezier(.34,1.5,.5,1)';
const play = (el, kf, ms = 340, o = {}) => calm.matches || document.hidden || !el?.animate ? null : el.animate(kf, {duration: ms, easing: OUT, ...o});
const roll = (el, t, up = 1) => { t = String(t); if (el.textContent === t) return; const first = !el.textContent; el.textContent = t; if (!first) play(el, [{opacity: 0, translate: `${up * 60}% 0`}, {opacity: 1, translate: '0 0'}], 360); };
const html = (el, s) => { if (el.h === s) return false; el.h = s; el.innerHTML = s; return true; }; // 바뀔 때만 다시 그린다(움직임이 끊기지 않게)
const thumbs = segs => segs.map(seg => { // 고른 버튼 뒤의 하얀 판이 미끄러져 간다. 크기를 먼저 다 재고 나서 옮긴다(화면 계산이 한 번으로 끝나게)
  let th = seg.querySelector('.th'); const b = seg.querySelector('[aria-pressed=true]');
  if (!th) { th = document.createElement('span'); th.className = 'th'; seg.prepend(th); } return [seg, th, b];
}).map(([seg, th, b]) => [th, b, b && b.offsetWidth && {width: b.offsetWidth + 'px', height: (seg.dataset.full ? seg.clientHeight - b.offsetTop * 2 : b.offsetHeight) + 'px', translate: `${b.offsetLeft}px ${b.offsetTop}px`}]).forEach(([th, b, to]) => {
  th.style.opacity = b ? 1 : 0; if (!to) return; if (!th.on) th.style.transition = 'none';
  Object.assign(th.style, to); if (!th.on) { th.offsetWidth; th.style.transition = ''; th.on = true; }
}), thumb = seg => { thumbs([seg]); };
let late = null; const batch = f => (...a) => { if (late) return f(...a); late = new Set(); try { return f(...a); } finally { const l = [...late]; late = null; thumbs(l); } }; // 그리는 동안에는 재지 않고 모아 두었다가 끝나고 한 번에
const press = (seg, f) => { for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', !!f(b)); seg.querySelector('.hv')?.classList.remove('on'); late ? late.add(seg) : thumb(seg); };
function fly(k, p) { // 아이템이 목록에서 챔피언에게 날아간다
  if (!from || calm.matches || document.hidden) return; const a = from, b = cells[p].getBoundingClientRect(), el = document.createElement('div'); from = null;
  el.className = 'fly'; el.innerHTML = icon(k); document.body.append(el); const w = el.offsetWidth / 2, h = el.offsetHeight / 2, x = a.left + a.width / 2 - w, y = a.top + a.height / 2 - h, X = b.left + b.width / 2 - w, Y = b.top + b.height * .82 - h;
  play(el, [{translate: `${x}px ${y}px`, scale: .8, opacity: .5}, {translate: `${x + (X - x) * .5}px ${Math.min(y, Y) + Math.abs(Y - y) * .28}px`, scale: 1.25, opacity: 1, offset: .5}, {translate: `${X}px ${Y}px`, scale: .55, opacity: .2}], 460, {easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards'}); setTimeout(() => el.remove(), 480);
}

// ---- 장착 효과 ---- (움직임은 fx.js 에 아이템마다 하나씩 있다. 여기서는 자리와 색만 넘긴다)
const HUE = typeof PICS === 'object' && PICS.i.hue ? Object.fromEntries(PICS.i.keys.map((k, n) => [k, PICS.i.hue[n]])) : {};
const tint = k => HUE[k] || '#e9c46a';
const baseOf = k => { const n = IT[k].n.replace(/^찬란한 /, ''); return IT[k].y === 'radiant' ? ITEMS.find(i => i.n === n && i.y !== 'radiant')?.k : k; }; // 찬란한 아이템은 원래 아이템 장면을 더 크게
const costCol = c => getComputedStyle(document.documentElement).getPropertyValue('--c' + c).trim();
function equip(k, p, wait = 0, parts, slot) {
  if (calm.matches || document.hidden) return; const i = IT[k], me = U.find(o => o.p === p)?.el; if (!me) return;
  const ms = FX.play({board: $('board'), box: $('fx'), p, key: k, base: baseOf(k), big: i.y === 'radiant', wait, parts, slot, icon, units: U.map(o => ({p: o.p, el: o.el, key: o.c, col: costCol(CH[o.c].c), role: CH[o.c].rl}))}) - wait;
  setTimeout(() => { const row = i.t && (document.querySelector(`.app.pick #dtr [data-see="${i.t}"]`) || rows.get(i.t)?.firstChild); if (row) play(row, [{background: tint(k) + '66'}, {background: tint(k) + '00'}], 1400); }, wait); // 상징이면 특성 줄도 같이 빛난다
  if (i.crown) setTimeout(() => { if (document.hidden) return; const a = me.getBoundingClientRect(), b = $('cnt').getBoundingClientRect(), el = document.createElement('div'); if (b.bottom < 0 || b.top > innerHeight) return; el.className = 'soar'; document.body.append(el); const X = a.left + a.width / 2, Y = a.top + a.height / 2, Z = b.left + b.width / 2, V = b.top + b.height / 2; play(el, [{translate: `${X}px ${Y}px`, scale: .4}, {translate: `${X + (Z - X) * .3}px ${Math.min(Y, V) + Math.abs(V - Y) * .2}px`, scale: 1.3, offset: .4}, {translate: `${Z}px ${V}px`, scale: .5}], 620, {easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards'}); setTimeout(() => { el.remove(); play($('cnt').parentElement, [{scale: 1}, {scale: 1.14, filter: 'brightness(1.8)'}, {scale: 1}], 520); }, 620); }, wait + ms * .62); // 늘어난 자리가 인원 수로 날아간다
}

// ---- 판 ----
const hexPts = (x, y, k) => [[0, -1], [.866, -.5], [.866, .5], [0, 1], [-.866, .5], [-.866, -.5]].map(([a, b]) => `${(x + a * 57.7 * k).toFixed(1)},${(y + b * 57.7 * k).toFixed(1)}`).join(' ');
const col = p => p % 7 + ((p / 7 | 0) % 2) / 2, rowOf = p => p / 7 | 0, spot = p => `${col(p) * 100}% ${rowOf(p) * 75}%`;
const TY = 5, TD = 12, RH = [[-0.1650,-0.9047],[-0.0990,-0.9352],[-0.0330,-0.9505],[0.0330,-0.9505],[0.0990,-0.9352],[0.1650,-0.9047],[0.7010,-0.5953],[0.7604,-0.5533],[0.8066,-0.5038],[0.8396,-0.4467],[0.8594,-0.3819],[0.8660,-0.3095],[0.8660,0.3095],[0.8594,0.3819],[0.8396,0.4467],[0.8066,0.5038],[0.7604,0.5533],[0.7010,0.5953],[0.1650,0.9047],[0.0990,0.9352],[0.0330,0.9505],[-0.0330,0.9505],[-0.0990,0.9352],[-0.1650,0.9047],[-0.7010,0.5953],[-0.7604,0.5533],[-0.8066,0.5038],[-0.8396,0.4467],[-0.8594,0.3819],[-0.8660,0.3095],[-0.8660,-0.3095],[-0.8594,-0.3819],[-0.8396,-0.4467],[-0.8066,-0.5038],[-0.7604,-0.5533],[-0.7010,-0.5953]]; // 타일은 말보다 TY 아래에 있고 두께는 TD. 그래서 말이 타일 위에 올라앉아 보인다
const one = (p, k, y = TY, z = .93) => `<polygon class="${k} r${rowOf(p)}" points="${RH.map(([x, v]) => `${(col(p) * 100 + 50 + x * 57.7 * z).toFixed(2)},${(rowOf(p) * 86.54 + 57.7 + y + v * 57.7 * z).toFixed(2)}`).join(' ')}"/>`, each = f => Array.from({length: 28}, (_, p) => f(p)).join(''), grid = each(p => one(p, ''));
const side = (k, m) => Array.from({length: 28}, (_, p) => { const X = col(p) * 100 + 50, Y = rowOf(p) * 86.54 + 57.7 + TY, r = 57.7 * .93, e = RH.filter(([x, v]) => v >= -.02 && x * m >= -.001).sort((s, t) => Math.abs(s[0]) - Math.abs(t[0]) || t[1] - s[1]).map(([x, v]) => [X + x * r, Y + v * r]); return `<polygon class="${k}" points="${[...e, ...e.map(([x, y]) => [x, y + TD]).reverse()].map(q => q.map(n => n.toFixed(2)).join()).join(' ')}"/>`; }).join('');
$('dots').innerHTML = Array.from({length: 28}, (_, p) => `<circle cx="${col(p) * 10 + 5}" cy="${rowOf(p) * 9 + 5}" r="1.5" fill="#ececec" opacity=".16"/>`).join('');
$('board').innerHTML = `<svg class="g" viewBox="0 0 750 375" aria-hidden="true"><defs><linearGradient id="tf" x2="0" y2="1"><stop class="a"/><stop class="b" offset="1"/></linearGradient><linearGradient id="te" x2="0" y2="1"><stop class="c"/><stop class="e" offset=".55"/></linearGradient><linearGradient id="ti" x2="0" y2="1"><stop class="a"/><stop class="m" offset=".45"/><stop class="b" offset="1"/></linearGradient><linearGradient id="tj" x2="0" y2="1"><stop class="a"/><stop class="b" offset="1"/></linearGradient><linearGradient id="gsl" x1=".08" y1=".08" x2=".56" y2=".7"><stop stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><linearGradient id="gsr" x1=".92" y1=".08" x2=".44" y2=".7"><stop stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><linearGradient id="ghl" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/></linearGradient><linearGradient id="gwl" x2="0" y2="1"><stop stop-color="#75757f"/><stop offset=".5" stop-color="#3c3c44"/><stop offset="1" stop-color="#131317"/></linearGradient><linearGradient id="gwr" x2="0" y2="1"><stop stop-color="#484850"/><stop offset=".5" stop-color="#25252b"/><stop offset="1" stop-color="#0b0b0e"/></linearGradient><linearGradient id="tz"><stop class="l" offset=".5"/><stop class="d" offset=".5"/></linearGradient></defs>${each(p => one(p, 'gs', TY + TD + 8, .98))}${side('wl', -1)}${side('wr', 1)}${each(p => `<g class="tl">${one(p, 'tw')}<g class="tg">${one(p, 'tb')}${one(p, 'tp')}${one(p, 'sl')}${one(p, 'sr')}${one(p, 'hl')}</g></g>`)}</svg><svg class="g hi" viewBox="0 0 750 375" aria-hidden="true">${grid}</svg>`
  + Array.from({length: 28}, (_, p) => `<button class="cell" data-p="${p}" style="left:${col(p) / 7.5 * 100}%;top:${rowOf(p) * 23.077}%"></button>`).join('')
  + `<div id="units" aria-hidden="true"></div><svg class="g front" viewBox="0 0 750 375" aria-hidden="true"></svg><div id="fx" aria-hidden="true"></div>`;
const cells = [...$('board').querySelectorAll('.cell')], tops = [...$('board').querySelectorAll('.tl')], lines = [...$('board').querySelectorAll('.hi polygon')];
let overP = -1, upP = -1; // 마우스가 있는 칸, 떠 있는 타일
function rise(p) { // 마우스 밑 타일은 떠오르고 옆 타일은 조금 따라 오른다. 내려갈 때는 천천히라서 지나간 자리가 물결로 남는다
  if (calm.matches) p = -1; if (p === upP) return; upP = p;
  heights(); SND.rise(p, p >= 0 && !!at(p));
}
const STAR = '<svg viewBox="0 0 20 19"><path d="M10 .4l2.8 6.1 6.7.8-4.9 4.6 1.3 6.6L10 15.2l-5.9 3.3 1.3-6.6L.5 7.3l6.7-.8z"/></svg>';
let U = []; // 화면에 놓인 조각 {p, c, el, st, it, s, i}
function piece(c) {
  const el = document.createElement('div'); el.className = 'u'; el.style.setProperty('--c', `var(--c${c.c})`);
  el.innerHTML = `<span class="lt"></span><span class="sh"></span><span class="lift"><span class="rim"></span><span class="gem"><i>${pic('c', c.k, 'face')}</i></span><span class="tx"><span class="st"></span><span class="nm" style="--n:${Math.max(...c.n.split(/ |(?=\()/).map(w => w.length))}">${esc(c.n)}</span><span class="it"></span></span></span>`;
  return el;
}
const chipsOf = x => x.i.map(k => icon(k)).join('');
function dress(o, x, fresh, load, beat) { // 별과 아이템. beat: 가장 큰 별이 박히는 때
  const c = CH[x.c], key = x.i.join();
  if (o.s !== x.s || fresh) {
    const st = o.el.querySelector('.st'); st.className = 'st s' + x.s; st.innerHTML = c.c ? STAR.repeat(x.s) : '';
    if (!fresh) { if (load) [...st.children].forEach((s, i) => play(s, [{scale: 0}, {scale: 1}], 360, {delay: i * 60, easing: POP, fill: 'backwards'})); else if (c.c && !calm.matches) stampStars(o, x, beat); }
    o.s = x.s; o.el.classList.toggle('s3', x.s === 3 && !!c.c); o.el.classList.toggle('s4', x.s > 3);
  }
  if (o.i !== key || fresh) { const it = o.el.querySelector('.it'), more = !fresh && o.i !== null && x.i.length > o.i.split(',').filter(Boolean).length; it.innerHTML = chipsOf(x); o.el.classList.toggle('has', !!x.i.length); if (more) { play(it.lastChild, [{scale: 0}, {scale: 1}], 380, {delay: 260, easing: POP, fill: 'backwards'}); } o.i = key; }
}
// 별 찍기: 별이 앞에서 날아와 하나씩 박힌다. 마지막 별 앞에서 챔피언이 살짝 들렸다가, 박히는 순간 칸과 함께 눌린다. 때는 소리(SND.STAR)와 같은 표를 읽는다
function stampStars(o, x, beat) { // 여럿이 함께 오르면 마지막 별이 모두 beat 에 박힌다
  const n = Math.min(4, x.s), T = SND.STAR[n], hit = T[n - 1], k = [0, .4, .8, 1, 1.15][n], st = [...o.el.querySelector('.st').children], lift = o.el.querySelector('.lift'), ST = 'rotateX(var(--stand))', up = 26 + 16 * n, D = hit + 330, at = ms => ms / D, W = Math.max(0, beat - hit) || 0;
  st.forEach((s, i) => { const last = i === n - 1, t = T[i], F = last ? 105 : 90, E = t + 240, q = ms => ms / E; play(s, [{scale: last ? 4.6 : 3.4, rotate: last ? '-26deg' : '-16deg', offset: 0}, {scale: last ? 4.6 : 3.4, rotate: last ? '-26deg' : '-16deg', offset: q(t - F), easing: 'cubic-bezier(.7,0,1,.6)'}, {scale: last ? .74 : .84, rotate: '0deg', offset: q(t), easing: 'cubic-bezier(.2,.8,.4,1)'}, {scale: last ? 1.22 : 1.1, rotate: '0deg', offset: q(t + 80)}, {scale: 1, rotate: '0deg', offset: 1}], E, {delay: W, easing: 'linear', fill: 'backwards'}); play(s, [{opacity: 0}, {opacity: 1}], 34, {delay: W + t - F, fill: 'backwards', easing: 'linear'}); });
  if (n > 1) play(lift, [{transform: `translateZ(calc(var(--lz)*30px + ${up * .82}px)) ${ST} scale(${1 + .03 * k})`, offset: at((hit - 58) * .55)}, {transform: `translateZ(calc(var(--lz)*30px + ${up}px)) ${ST} scale(${1 + .035 * k})`, offset: at(hit - 58), easing: 'cubic-bezier(.8,0,1,.7)'}, {transform: `translateZ(0) ${ST} scale(${1 + .10 * k},${1 - .13 * k})`, offset: at(hit), easing: 'cubic-bezier(.2,.8,.4,1)'}, {transform: `translateZ(calc(var(--lz)*30px + ${6 * k}px)) ${ST} scale(${1 - .025 * k},${1 + .04 * k})`, offset: at(hit + 120)}], D, {delay: W, easing: 'linear'}); // 처음과 끝은 적지 않아서 지금 자세에서 이어진다
  play(o.el.querySelector('.gem'), [{filter: 'brightness(1)', offset: 0}, {filter: 'brightness(1)', offset: at(hit - 8)}, {filter: `brightness(${(1 + .48 * k).toFixed(2)})`, offset: at(hit), easing: 'cubic-bezier(.1,.8,.2,1)'}, {filter: 'brightness(1)', offset: at(hit + 190)}, {filter: 'brightness(1)', offset: 1}], D, {delay: W, easing: 'linear'});
  const p = x.p; clearTimeout(o.slam); o.slam = setTimeout(() => { if (document.hidden || calm.matches || at0(p) !== x.c) return; quake(p, n); if (n > 2) { o.el.classList.remove('glint'); o.el.offsetWidth; o.el.classList.add('glint'); } }, W + hit);
}
const at0 = p => at(p)?.c;
// 별이 박힌 힘이 칸을 누르고 물결로 퍼진다. 별이 많을수록 세고 멀리 간다
function quake(p, n) {
  const k = [0, .45, .85, 1.15, 1.45][n]; shove(p, -330 * k); Q.vy += (col(p) - 3.25) * 6.5 * k; Q.vx -= (rowOf(p) - 1.2) * 8 * k + 5 * k; wake();
  if (n > 1) for (let i = 0; i < 28; i++) { const d = Math.hypot(K3[i].X - K3[p].X, K3[i].Y - K3[p].Y) / 100; if (i !== p && d < 1.4 + n * .75) setTimeout(() => shove(i, (at(i) ? 70 : 118) * k / d ** .9), d * 46); }
}
// 판의 기울기: 용수철처럼 마우스를 따라가고, 말이 떨어진 쪽으로 출렁인다
const B3 = $('board'), Q = {x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: 0, t: 0};
function lean(now) {
  const dt = Math.min(.032, (now - Q.t) / 1000 || .016); Q.t = now; const flat = document.documentElement.classList.contains('drg'), tx = flat ? 0 : Q.tx, ty = flat ? 0 : Q.ty;
  Q.vx += ((tx - Q.x) * 95 - Q.vx * 11) * dt; Q.vy += ((ty - Q.y) * 95 - Q.vy * 11) * dt; Q.x += Q.vx * dt; Q.y += Q.vy * dt; Q.f = (Q.f ?? 1) + ((flat ? 0 : 1) - (Q.f ?? 1)) * Math.min(1, dt * 12);
  B3.style.transform = `rotateX(calc(var(--lay) * ${Q.f.toFixed(3)} + ${Q.x.toFixed(3)}deg)) rotateY(${Q.y.toFixed(3)}deg)`; if (F3.firstChild) front();
  const rest = Math.abs(tx - Q.x) + Math.abs(ty - Q.y) + Math.abs(Q.vx) + Math.abs(Q.vy) < .02 && !flat && Q.f > .999; if (rest || calm.matches) { Q.on = 0; if (calm.matches) B3.style.transform = ''; } else requestAnimationFrame(lean);
}
const wake = () => { if (Q.on || calm.matches || document.hidden) return; Q.on = 1; Q.t = performance.now(); requestAnimationFrame(lean); };
const hop = (el, wait = 0, z = 0) => play(el.querySelector('.lift'), [{transform: `translateZ(${z}px) rotateX(var(--stand))`}, {transform: 'translateZ(74px) rotateX(calc(var(--stand) - 14deg))', offset: .45, easing: 'cubic-bezier(.5,0,.9,.6)'}, {transform: 'rotateX(var(--stand)) scale(1)', offset: .74}, {transform: 'rotateX(var(--stand)) scale(1.05,.94)', offset: .84}, {transform: 'rotateX(var(--stand))'}], 560, {delay: wait, easing: 'cubic-bezier(.2,.7,.4,1)'});
// 칸 하나하나가 높이와 무게가 있는 블록이다. 바닥은 그대로 있고 윗면만 오르내려서, 올라온 만큼 옆면이 드러난다
const RIM = m => [[0, .9505], ...RH.filter(([x, v]) => v >= -.02 && x * m >= -.001).sort((s, t) => Math.abs(s[0]) - Math.abs(t[0]) || t[1] - s[1])], RL = RIM(-1), RR = RIM(1), R0 = 57.7 * .93;
const K3 = tops.map((el, i) => ({h: 0, v: 0, to: 0, k: 150, X: col(i) * 100 + 50, Y: rowOf(i) * 86.54 + 57.7 + TY, top: el.querySelector('.tg'), line: lines[i], sl: el.querySelector('.sl'), sr: el.querySelector('.sr'), hl: el.querySelector('.hl'), wl: B3.querySelectorAll('.wl')[i], wr: B3.querySelectorAll('.wr')[i]}));
const above = K3.map((_, i) => { const r = rowOf(i); if (!r) return [null, null]; const f = d => K3.findIndex(o => Math.abs(o.Y - K3[i].Y + 86.54) < 1 && Math.abs(o.X - K3[i].X - d) < 1); return [f(-50), f(50)].map(j => j < 0 ? null : j); });
const shape = o => { // 윗면이 h 만큼 뜬 블록을 그린다
  const q = Math.round(o.h * 5) / 5; if (o.q === q) return; o.q = q; // 눈에 안 보일 만큼 작은 움직임은 다시 그리지 않는다
  const s = 1 + o.h * .0011, f = n => n.toFixed(2), wall = e => [...e.map(([x, v]) => `${f(o.X + x * R0 * s)},${f(o.Y - o.h + v * R0 * s)}`), ...e.map(([x, v]) => `${f(o.X + x * R0)},${f(o.Y + v * R0 + TD)}`).reverse()].join(' ');
  const tf = `translate(${f(o.X)} ${f(o.Y - o.h)}) scale(${s.toFixed(4)}) translate(${f(-o.X)} ${f(-o.Y)})`; o.top.setAttribute('transform', tf); o.line?.setAttribute('transform', tf); o.wl.setAttribute('points', wall(RL)); o.wr.setAttribute('points', wall(RR)); o.wl.style.fillOpacity = o.wr.style.fillOpacity = Math.max(.42, Math.min(1, .42 + o.h * .03)).toFixed(3); // 높이 올라온 옆면일수록 빛을 받는다
  const g = Math.max(0, Math.min(1, o.h / 22)); o.hl.style.visibility = g > .02 ? 'visible' : 'hidden'; o.hl.style.fillOpacity = g.toFixed(2); o.hl.style.strokeOpacity = (g * .42).toFixed(3);
};
K3.forEach(shape);
let beat = 0, tick3 = 0;
function heave(now) {
  const dt = Math.min(.03, (now - tick3) / 1000 || .016) / 2; tick3 = now; let busy = false;
  for (let n = 0; n < 2; n++) for (const o of K3) { o.v += ((o.to - o.h) * o.k - o.v * (o.to > o.h ? 15 : 12)) * dt; o.h += o.v * dt; if (o.h < -8) { o.h = -8; o.v *= -.2; } }
  for (const o of K3) { const live = Math.abs(o.v) > .15 || Math.abs(o.to - o.h) > .04; if (live) { busy = true; shape(o); } else if (o.h !== o.to) { o.h = o.to; o.v = 0; o.q = null; shape(o); } }
  K3.forEach((o, i) => above[i].forEach((j, n) => { const d = j === null ? 0 : Math.max(0, Math.min(1, (K3[j].h - o.h) / 24)), el = n ? o.sr : o.sl; if (el.d === undefined || Math.abs(el.d - d) > .015 || (!d && el.d)) { el.d = d; el.style.visibility = d > .02 ? 'visible' : 'hidden'; el.style.fillOpacity = d.toFixed(2); } })); // 위 칸이 솟으면 아래 칸에 그림자가 진다
  front(); if (busy) requestAnimationFrame(heave); else beat = 0;
}
// 앞줄 빈칸이 솟으면 바로 뒤에 선 말의 아랫부분을 가린다. 솟은 윗면만 .front 에 베껴서 뒤쪽 말보다 앞, 앞줄 말보다 뒤에 둔다
const F3 = B3.querySelector('.front');
function view() { // 보는 눈의 자리를 판 위에서 구한다. q 는 화면의 점을 판에서 잰 자리로 바꾼다(가운데가 0)
  const F = B3.parentElement, c = getComputedStyle(F), [px, py] = c.perspectiveOrigin.split(' ').map(parseFloat), W = B3.offsetWidth / 2, H = B3.offsetHeight / 2, M = new DOMMatrix(getComputedStyle(B3).transform).inverse();
  const q = (x, y, z) => M.transformPoint(new DOMPoint(x - B3.offsetLeft - W, y - B3.offsetTop - H, z)); return {F, W, H, q, e: q(px, py, parseFloat(c.perspective) || 1250)};
}
function front() {
  let n = 0;
  K3.forEach((o, i) => {
    const on = o.h > 5.5 && !at(i) && above[i].some(j => j !== null && at(j)); if (!on) { if (o.f) { o.f.remove(); o.f = null; } return; } n++;
    if (!o.f) { o.f = tops[i].cloneNode(true); o.fp = ['tg', 'sl', 'sr', 'hl'].map(k => [o[k === 'tg' ? 'top' : k], o.f.querySelector('.' + k)]); const e = o.f.querySelector('.tb').cloneNode(); e.setAttribute('class', 'fs'); o.fp[0][1].prepend(e); F3.append(o.f); }
    for (const [a, b] of o.fp) for (const k of ['transform', 'style', 'data-g']) { const v = a.getAttribute(k); if (v !== b.getAttribute(k)) v === null ? b.removeAttribute(k) : b.setAttribute(k, v); }
    o.f.style.opacity = Math.min(1, (o.h - 5.5) / 6).toFixed(2); // 조금씩 앞으로 나와서 툭 바뀌지 않는다
  });
  F3.style.display = n ? 'block' : 'none'; if (!n) return;
  // 앞으로 뺀 만큼 커 보이지 않게, 보는 눈의 자리를 판 위에서 구해 그 점을 축으로 줄인다. 그래서 원래 칸과 꼭 겹친다
  const Z = K3.some((o, i) => o.f && above[i].includes(sel)) ? 90 : 40, {W, H, e} = view();
  F3.style.transformOrigin = `${(W + e.x).toFixed(2)}px ${(H + e.y).toFixed(2)}px`; F3.style.transform = `translateZ(${Z}px) scale(${(1 - Z / e.z).toFixed(5)})`;
}
const stir = () => { if (!beat && !document.hidden) { beat = 1; tick3 = performance.now(); requestAnimationFrame(heave); } };
const shove = (i, v) => { K3[i].v += v; stir(); };
let byKey = false; addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true); // 테두리는 키보드로 칸을 옮겨 다닐 때만 나온다
function glow() { // 놓을 칸, 키보드로 고른 칸, 누른 칸의 빛은 윗면에 붙어서 같이 움직인다
  K3.forEach((o, i) => { const c = cells[i], g = c.classList.contains('over') ? 'over' : byKey && c.matches(':focus-visible') ? 'key' : i === sel ? 'sel' : ''; if (o.g !== g) { o.g = g; o.hl.setAttribute('data-g', g); } });
}
B3.addEventListener('focusin', glow); B3.addEventListener('focusout', () => setTimeout(glow));
function heights() { // 챔피언이 선 칸은 무거워서 덜 오른다
  K3.forEach((o, i) => { const full = !!at(i), up = i === upP, near = upP >= 0 && !up && touch(upP, i); o.to = up ? (full ? 8 : 23) : i === sel ? (full ? 5 : 16) : near ? (full ? .8 : 4.6) : 0; o.k = up ? 175 : near ? 70 : 120; });
  if (calm.matches) K3.forEach(o => { if (o.h || o.v || o.q) { o.h = o.v = o.to = 0; o.q = null; shape(o); o.sl.style.visibility = o.sr.style.visibility = 'hidden'; o.sl.d = o.sr.d = 0; } }); else stir();
  front();
}
new MutationObserver(heights).observe(B3, {subtree: true, attributes: true, attributeFilter: ['aria-label']}); cells.forEach(c => new MutationObserver(glow).observe(c, {attributes: true, attributeFilter: ['class']})); // 말이 앉거나 떠나면 칸 무게를 다시 잰다
B3.addEventListener('pointerdown', e => { const c = e.target.closest('.cell'); if (c && !calm.matches) shove(+c.dataset.p, -210); }); // 누르면 눌린다
function land(p, delay, k) { // 말이 앉으면 칸이 무게에 눌렸다 올라오고, 옆 칸으로 퍼지고, 판이 그쪽으로 기운다
  if (calm.matches || document.hidden) return;
  setTimeout(() => { shove(p, -190); Q.vy += (col(p) - 3.25) * 5.2 * k; Q.vx -= (rowOf(p) - 1.2) * 6 * k; wake(); }, delay); setTimeout(() => { for (let i = 0; i < 28; i++) if (i !== p && touch(p, i)) shove(i, -62); }, delay + 60);
}
let sig = '';
function sync(mode) { // 같은 챔피언은 미끄러져 옮겨 가고, 새 챔피언은 톡 놓인다
  const now = S.u.map(x => [x.p, x.c, x.s, x.i]).join(); if (now !== sig) { sig = now; FX.stop(); SND.hush(); } // 판이 바뀌면 하던 장착 효과는 바로 그친다
  const left = new Set(U), got = new Map(), far = (a, b) => Math.hypot(col(a) - col(b), rowOf(a) - rowOf(b));
  for (const x of S.u) for (const o of left) if (o.p === x.p && o.c === x.c) { left.delete(o); got.set(x, o); break; }
  for (const x of S.u) if (!got.has(x)) { const o = [...left].filter(o => o.c === x.c).sort((a, b) => far(a.p, x.p) - far(b.p, x.p))[0]; if (o) { left.delete(o); got.set(x, o); } }
  for (const o of left) { o.el.classList.add('out'); setTimeout(() => o.el.remove(), calm.matches ? 0 : 240); }
  let n = 0; const hits = [], load = mode === 'load', gone = left.size; if (load || gone) SND.hush();
  const up = load ? 0 : Math.max(0, ...S.u.filter(x => CH[x.c].c && got.has(x) && got.get(x).s !== x.s).map(x => Math.min(4, x.s))); // 별이 바뀐 말 가운데 가장 큰 별
  const late = up && !calm.matches && S.u.some(x => got.get(x)?.p !== x.p) ? 200 : 0, beat = late + (SND.STAR[up]?.at(-1) || 0); // 새로 앉거나 옮기는 말이 있으면 다 앉은 다음에 별을 찍는다
  const bag = d => load ? null : S.u.find(x => got.has(x) && (x.i.length - (got.get(x).i || '').split(',').filter(Boolean).length) * d > 0), off = bag(-1), on = off ? null : bag(1); // 아이템이 빠진 말, 늘어난 말
  U = S.u.slice().sort((a, b) => a.p - b.p).map(x => {
    let o = got.get(x); const fresh = !o; if (fresh) o = {c: x.c, el: piece(CH[x.c])};
    const held = o.el.classList.contains('drag'); o.el.classList.remove('drag', 'swap', 'want'); o.el.classList.toggle('hov', o.p === overP && !g?.el); const from0 = o.p, wait = mode === 'load' ? n++ * 46 : 0; o.el.style.setProperty('--d', wait + 'ms'); o.el.style.setProperty('--k', x.p % 5);
    dress(o, x, fresh, load, beat); o.p = x.p; const ms = calm.matches ? n * 14 : fresh && !spawn ? wait + 406 : wait + 190; if (fresh && !spawn) { land(x.p, wait + 400, load ? .5 : 1); hits.push({p: x.p, ms, k: load ? .85 : 1}); } else if (spawn || from0 !== x.p) { hop(o.el, wait, held || spawn ? HELD : 0); land(x.p, wait + 190, .8); hits.push({p: x.p, ms, k: spawn ? .9 : .62}); }
    if (fresh) {
      if (spawn) { o.el.style.transition = 'none'; o.el.style.translate = spawn; $('units').append(o.el); o.el.offsetWidth; o.el.style.transition = ''; }
      else { o.el.classList.add('in'); $('units').append(o.el); setTimeout(() => o.el.classList.remove('in'), 1000); }
    }
    o.el.style.translate = spot(x.p); return o;
  });
  spawn = null; dim(); lamp();
  SND.put(hits); if (gone && !hits.length) for (let i = 0; i < Math.min(gone, 3); i++) SND.hit('drop', i * 58, {g: 1 - i * .22, rate: 1 - i * .07}); // 한꺼번에 치우면 짧게 세 번
  if (up) SND.hit('star' + up, 1 + late);
  if (!hits.length && !gone && !up && !giving) { // 아이템만 바뀌었을 때: 빼면 톡 빠지는 소리, 되돌려서 다시 생기면 붙는 소리
    if (off) { const pan = SND.pan(off.p); SND.hit('pick', 0, {g: 1.4, rate: 1.2, pan}); SND.hit('item', 0, {g: .28, rate: .8, pan}); } else if (on) SND.hit('item', 0, {g: .6, pan: SND.pan(on.p)});
  }
}
// 무대 조명: 아이템 셋을 든 주력의 그림에서 뽑은 색
let TINT = {};
const lamp = () => {
  const l = S.u.filter(x => x.i.length > 2), lead = l.filter(x => CH[x.c].g !== 'T'); for (const o of U) { const x = at(o.p), h = x && TINT[x.c]; o.el.classList.toggle('lead', !!x && lead.includes(x)); if (h !== undefined) o.el.style.setProperty('--hue', h); }
  const m = lead.sort((a, b) => b.s * CH[b.c].c - a.s * CH[a.c].c)[0] || l[0], h = m && TINT[m.c]; for (const id of ['stage', 'board']) $(id).style.setProperty('--glow', h === undefined ? '#2d2d2f' : `oklch(.35 .07 ${h})`); // 좁은 화면에서는 #stage 에 상자가 없어 판에도 따로 준다
};
const tints = () => { const im = new Image(); im.onload = () => { try { const {cols: C, rows: R, keys} = PICS.c, n = 8, c = document.createElement('canvas'), g = c.getContext('2d', {willReadFrequently: true}); c.width = C * n; c.height = R * n; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); const lin = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92;
  keys.forEach((k, i) => { const d = g.getImageData(i % C * n, (i / C | 0) * n, n, n).data; let A = 0, B = 0; for (let j = 0; j < d.length; j += 4) { const r = lin(d[j]), q = lin(d[j + 1]), b = lin(d[j + 2]), L = Math.cbrt(.4122 * r + .5363 * q + .0515 * b), M = Math.cbrt(.2119 * r + .6807 * q + .1074 * b), Z = Math.cbrt(.0883 * r + .2817 * q + .63 * b), x = 1.978 * L - 2.4286 * M + .4506 * Z, y = .0259 * L + .7828 * M - .8087 * Z, w = Math.hypot(x, y); A += x * w; B += y * w; } TINT[k] = Math.round((Math.atan2(B, A) * 180 / Math.PI + 360) % 360); }); lamp(); } catch {} }; im.src = PICS.c.src; };
let hc = null; // 목록에서 마우스를 올린 챔피언
const dim = () => { for (const o of U) { const x = at(o.p), t = !!hl && !!x && traitsOf(x).includes(hl); o.el.classList.toggle('dimd', !!hl && !!x && !t); o.el.classList.toggle('call', t || (!!hc && x?.c === hc)); } };
const lifted = () => { for (const o of U) o.el.classList.toggle('sel', o.p === sel); glow(); heights(); }; // 누른 칸은 따로 테두리를 얹지 않고, 칸과 챔피언이 올라온 채로 있다

// ---- 그리기 ----
let lastLv = 0, lastM = 0, lastL = 0;
const rowTops = () => new Map([...rows].map(([k, el]) => [k, el.offsetTop]));
const draw = batch(mode => {
  const was = rowTops(); // 바꾸기 전에 재 둔다
  for (const el of cells) {
    const p = +el.dataset.p, x = at(p), c = x && CH[x.c], pos = `${rowOf(p) + 1}열 ${p % 7 + 1}번`;
    el.classList.toggle('on', !!x); el.setAttribute('aria-pressed', sel === p);
    el.setAttribute('aria-label', x ? `${pos} ${c.n} ${x.s}성 ${x.i.map(k => IT[k].n).join(', ')}` : pos + ' 빈칸');
  }
  sync(mode); lifted();
  roll($('lv'), S.lv + '레벨', S.lv < lastLv ? -1 : 1); lastLv = S.lv; $('lvd').disabled = S.lv < 2; $('lvu').disabled = S.lv > 10;
  const n = counted(), m = limit(), pp = $('pips'); while (pp.children.length < Math.max(n, m)) pp.append(document.createElement('i')); while (pp.children.length > Math.max(n, m)) pp.lastChild.remove();
  [...pp.children].forEach((e, i) => { e.className = (i < n ? (i < m ? 'f' : 'x') : '') + (i >= S.lv && i < m ? ' plus' : ''); });
  if (lastM && m - S.lv > lastM - lastL) { play(pp.children[m - 1], [{scale: 3.4, background: '#fff'}, {scale: 1.2}], 900, {easing: POP}); play($('cnt'), [{scale: 1.28, color: '#ffd66b'}, {scale: 1}], 800); } lastM = m; lastL = S.lv; $('cnt').dataset.tip = `${S.lv}레벨이라 ${S.lv}명${m > S.lv ? `, 전략가 아이템으로 +${m - S.lv}명` : ''}`;
  $('cnt').textContent = `${n} / ${m}` + (n > m ? `, ${n - m}명 초과` : ''); $('cnt').classList.toggle('bad', n > m);
  $('undo').disabled = !past.length; $('redo').disabled = !next.length; $('clear').disabled = !S.u.length; $('save').disabled = $('saveas').disabled = $('copy').disabled = !filled(); $('snap').disabled = !S.u.length; press($('stg'), b => +b.dataset.w === S.w); for (const b of $('stg').children) { const w = +b.dataset.w; if (w !== S.w && !S.st[w] && filled()) b.dataset.tip = w < 2 ? '후반 배치로 초안 만들기' : '지금 배치 가져오기'; else delete b.dataset.tip; } $('saveas').hidden = !S.id;
  if (document.activeElement !== $('nm') && $('nm').value !== S.name) { $('nm').value = S.name; play($('nm'), [{opacity: 0, translate: '-10px 0'}, {opacity: 1, translate: '0 0'}], 420); }
  const nt = filled() && S.note, way = path();
  if (html($('note'), way ? `${nt ? two(nt.w) : ''}${way}` : nt ? `${two(nt.w)}${nt.a.length ? `<div><span>추천 증강</span> ${nt.a.map(esc).join(', ')}</div>` : ''}${nt.f.length ? `<div><span>최애</span> ${nt.f.map(esc).join(', ')}</div>` : ''}` : `<span>${filled() ? '' : '추천 덱을 누르거나 챔피언을 끌어 놓아 보세요.'}</span>`)) play($('note'), [{opacity: 0}, {opacity: 1}], 420);
  drawUnit(); drawChips(); drawSide(was); keep();
});
const two = w => { const [x, ...y] = w.split(', '); return `<div><span>${esc(x)}</span> ${esc(y.join(', ') || '추천 덱')}</div>`; };
let who = null, star0 = 0, picked = false; const last = {};
const tris = s => s.replace(/(\d[\d,.]*%?)\/(\d[\d,.]*%?)\/(\d[\d,.]*%?)/g, (_, a, b, c) => a === b && b === c ? a : `<span class="tri"><i>${a}</i>/<i>${b}</i>/<i>${c}</i></span>`);
const nums = (s, v) => tris(esc(s).replace(/((?:\d[\d,.]*%?\/){2}\d[\d,.]*%?|\d[\d,.]*%?) ?\((공격력|주문력) 비례\)/g, (m, n, w) => { // 공격력이나 주문력 하나에만 비례하는 수치는 아이템만큼 키운다
  const f = w === '공격력' ? v.ad : v.ap; return f === 1 ? m : `<span class="up">${n.replace(/\d[\d,]*(?:\.\d+)?/g, x => { const y = +x.replace(/,/g, '') * f; return String(y < 10 ? Math.round(y * 10) / 10 : Math.round(y)); })}</span> (${w} 비례)`; }));
function num(el, v, base, d = 0, unit = '', pre = '') { // 수치가 바뀌면 숫자가 굴러가고 늘어난 만큼 떠오른다
  const f = x => pre + x.toLocaleString('ko', {maximumFractionDigits: d}) + unit, was = el.v; el.classList.toggle('up', v > base + .001); el.classList.toggle('down', v < base - .001);
  if (v !== base && !pre) el.dataset.tip = `기본 ${f(base)}`; else delete el.dataset.tip;
  if (was !== undefined && !el.textContent) el.textContent = f(was); // 칸을 새로 그려도 숫자가 비지 않게
  if (was === v) return; el.v = v; cancelAnimationFrame(el.raf); clearTimeout(el.end); if (was === undefined || calm.matches || document.hidden) { el.textContent = f(v); return; }
  const t0 = performance.now(), go = now => { const k = Math.min(1, (now - t0) / 520), e = 1 - (1 - k) ** 3; el.textContent = f(+(was + (v - was) * e).toFixed(d)); if (k < 1) el.raf = requestAnimationFrame(go); }; el.raf = requestAnimationFrame(go);
  el.end = setTimeout(() => { cancelAnimationFrame(el.raf); el.textContent = f(v); }, 640); // 창이 가려져 화면이 멈춰도 마지막 숫자는 꼭 맞춘다
  if (el.dataset.n && !el.classList.contains('now')) return; const s = document.createElement('i'); s.className = 'gain' + (v < was ? ' less' : ''); s.textContent = (v > was ? '+' : '−') + Math.abs(+(v - was).toFixed(d)).toLocaleString('ko') + unit; el.after(s); play(s, [{opacity: 0, translate: '0 6px'}, {opacity: 1, translate: '0 -8px', offset: .25}, {opacity: 1, translate: '0 -12px', offset: .7}, {opacity: 0, translate: '0 -20px'}], 1300, {fill: 'forwards'}); setTimeout(() => s.remove(), 1300);
}
function drawUnit() {
  const x = sel === null ? null : at(sel), app = document.querySelector('.app'); $('dfull').hidden = !x; $('dempty').hidden = !!x;
  if (app.classList.toggle('pick', !!x) !== picked) { picked = !!x; app.querySelector('.right').scrollTop = 0; if (!x) play($('side'), [{opacity: 0, translate: '-18px 0'}, {opacity: 1, translate: '0 0'}], 420); }
  if (!x) { who = null; $('dempty').textContent = sel === null ? '챔피언을 누르면 스탯과 아이템이 나와요.' : '이 칸에 놓을 챔피언을 골라 주세요.'; return; }
  const c = CH[x.c], k = c.k + sel, moved = who !== k; who = k;
  if (moved) { play($('dfull'), [{opacity: 0, translate: '22px 0'}, {opacity: 1, translate: '0 0'}], 420); html($('dface'), face(c.k)); }
  $('dname').textContent = c.n; $('dinfo').textContent = c.c ? `${c.c}코스트${size(x) > 1 ? ', 자리 2칸' : ''}` : '소환물';
  { const all = calcTraits(S.u); html($('dtr'), traitsOf(x).map(k => [k, all.find(t => t.k === k)]).filter(([, t]) => t).map(([k, t]) => `<button class="tc ${t.on ? t.on[1] : 'off'}" data-see="${k}"><b>${sym(TR[k])}</b>${esc(TR[k].n)}${t.solo ? '' : `<em>${t.c}</em>`}</button>`).join('')); }
  $('ditems').hidden = !c.c; $('stars').hidden = !c.c && !c.h;
  const v = calc(x), tb = [['체력', c.h, v.h], ['공격력', c.ad, v.a]].filter(r => r[1]);
  if (moved) $('rows').h = $('base').h = null;
  html($('rows'), tb.map(([n]) => `<div><span>${si(n)}</span>${[0, 1, 2, 3].map(i => `<span class="c"><b data-n="${i + 1}">–</b></span>`).join('')}</div>`).join(''));
  for (const b of $('stars').querySelectorAll('button')) b.disabled = !c.c && +b.dataset.star > 1;
  press($('stars'), b => +b.dataset.star === x.s); $('dfull').dataset.s = Math.min(x.s, 3); for (const b of $('rows').querySelectorAll('b')) b.classList.toggle('now', +b.dataset.n === x.s);
  tb.forEach((q, i) => [...$('rows').children[i].querySelectorAll('b')].forEach((b, n) => { if (n < 3) num(b, q[2][n], q[1][n]); }));
  const list = c.h ? [...v.l, ...(c.sk?.m[1] ? [['마나', `${c.sk.m[0]} / ${c.sk.m[1]}`]] : [])] : [], box = $('base'), had = new Set([...box.children].map(e => e.dataset.k)), first = html(box, list.map(([n]) => `<div data-k="${n}">${si(n)}<span class="c"><b></b></span></div>`).join('')) && moved;
  list.forEach(([n, a, b, d, u, pre], i) => { const e = box.children[i], el = e.querySelector('b'); if (typeof a === 'string') el.textContent = a; else { if (el.v === undefined && !moved) el.v = last[n]; num(el, a, b, d, u, pre); last[n] = a; } if (!first && !moved && !had.has(n)) play(e, [{opacity: 0, translate: '18px 0'}, {opacity: 1, translate: '0 0'}], 420); });
  for (const n in last) if (!list.some(l => l[0] === n)) delete last[n];
  const eff = [...new Set(x.i)].map(k => [k, IT[k]]).filter(([, i]) => i.more.length || statList(i).length);
  html($('eff'), eff.map(([k, i]) => `<div style="--t:${tint(k)}">${icon(k)}<p>${recipe(i)}<b>${statHtml(i) || esc(i.n)}</b>${i.more.length ? `<span>${sx(esc(i.more.join('. ')))}</span>` : ''}</p></div>`).join('')); $('eff').hidden = !eff.length;
  html($('skill'), c.sk ? `<h2><span data-tip="${x.i.length ? '아이템까지 더한 값 (특성과 전투 중에 쌓이는 효과는 빠짐)' : '아이템과 특성을 뺀 기본값'}">${esc(c.sk.n)}</span></h2>${c.sk.p.map(s => `<p>${sx(nums(s, v))}</p>`).join('')}${x.s > 3 ? '<p class="dim">4성 수치는 아직 공개되지 않았어요.</p>' : ''}` : '');
  if (!moved && star0 !== x.s) { const d = (x.s > star0 ? 1 : -1) * 12; for (const i of $('skill').querySelectorAll(`.tri i:nth-of-type(${Math.min(x.s, 3)})`)) play(i, [{opacity: 0, translate: -d + 'px 0'}, {opacity: 1, translate: '0 0'}], 420); } star0 = x.s;
  $('dmove').classList.toggle('main', moving); $('dmove').setAttribute('aria-pressed', moving);
  const was = $('slots').querySelectorAll('.slot:not(.e)').length;
  if (html($('slots'), [0, 1, 2].map(n => x.i[n] ? `<button class="slot" data-off="${n}" data-si="${x.i[n]}" aria-label="${esc(IT[x.i[n]].n)} 빼기" style="--t:${tint(x.i[n])}">${icon(x.i[n])}<span>${esc(IT[x.i[n]].n)}</span></button>` : '<button class="slot e" data-pick aria-label="아이템 고르기" data-tip="아이템 고르기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button>').join('')) && !moved && x.i.length > was) { const e = $('slots').children[x.i.length - 1], t = tint(x.i.at(-1)); for (const y of e.children) play(y, [{opacity: 0, translate: '24px 0'}, {opacity: 1, translate: '0 0'}], 420); play(e, [{boxShadow: `inset 0 0 0 2px ${t}, inset 0 0 34px ${t}`}, {boxShadow: 'inset 0 0 0 2px #0000, inset 0 0 34px #0000'}], 1100); }
  html($('rec'), c.i.length ? '<span>추천</span>' + c.i.filter(k => IT[k]).slice(0, 5).map(ib).join('') : '');
}
const rows = new Map();
function drawSide(was = rowTops()) {
  const ts = calcTraits(S.u), box = $('traits');
  if (openT && !ts.some(t => t.k === openT)) openT = null;
  for (const [k, el] of rows) if (!ts.some(t => t.k === k)) { el.remove(); rows.delete(k); }
  box.querySelector('.none')?.remove(); if (!ts.length) box.insertAdjacentHTML('beforeend', '<p class="dim none">아직 없어요.</p>');
  ts.forEach((t, i) => {
    let el = rows.get(t.k); const o = TR[t.k], fresh = !el;
    if (fresh) { el = document.createElement('div'); el.innerHTML = `<button class="tr" data-t="${t.k}"><b></b><span></span><em></em></button><div class="more"><div></div></div>`; rows.set(t.k, el); }
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
    el.className = (t.on ? t.on[1] : 'off') + (openT === t.k ? ' open' : '');
    const [b, n, s] = el.firstChild.children; el.firstChild.setAttribute('aria-expanded', openT === t.k); html(b, sym(o));
    if (s.textContent !== String(t.c)) { s.textContent = t.c; if (!fresh) { play(b, [{scale: .8}, {scale: 1}], 420, {easing: POP}); play(s, [{scale: 1.35, color: '#fff'}, {scale: 1}], 420); } }
    const up = t.st.find(a => a[0] > t.c); html(n, `<span>${esc(o.n)}</span>` + (t.solo ? '<small class="one">고유 특성</small>' : `<small class="mt" title="${t.st.map(a => a[0]).join(', ')}">${t.st.map((a, i) => { const p = i ? t.st[i - 1][0] : 0, f = Math.max(0, Math.min(1, (t.c - p) / (a[0] - p))); return `<i style="flex:${a[0] - p}"><u style="width:${f * 100}%"></u></i>`; }).join('')}</small>`)); s.dataset.up = t.solo ? '' : up ? '/ ' + up[0] : '완성';
    const m = el.lastChild; m.inert = openT !== t.k;
    if (openT === t.k) html(m.firstChild, `${o.vary ? '<p>어떤 챔피언이 받는지 게임마다 달라서 여기서는 셀 수 없어요.</p>' : ''}${o.x ? `<p>${sx(esc(o.x))}</p>` : ''}${Object.entries(o.d).map(([k, v]) => `<p><b>${esc(k)}</b> ${sx(esc(v))}</p>`).join('')}<button data-filter="${o.k}">이 특성 챔피언 보기</button>`);
    el.fresh = fresh;
  });
  for (const [k, el] of rows) { if (el.fresh) play(el, [{opacity: 0, translate: '14px 0'}, {opacity: 1, translate: '0 0'}], 380); else { const d = was.get(k) - el.offsetTop; if (d) play(el, [{translate: `0 ${d}px`}, {translate: '0 0'}], 460); } }
  const un = best(S.u).filter(x => CH[x.c].u);
  html($('unl'), un.length ? '<h2>해금 확인</h2><ul class="ul">' + un.map(x => {
    const c = CH[x.c], tries = [S.u, ...S.st.slice(0, S.w).filter(b => b && b.lv >= c.ul).map(b => b.u), ...Object.entries(S.by || {}).filter(([l]) => +l < S.lv && +l >= c.ul).map(([, u]) => u)].map(u => unlock(c, u.filter(y => y.c !== x.c))), r = tries.find(r => r && r[0] >= r[1]) || tries[0]; let s = '직접 채워야 해요', k = ''; // 앞 시기에 채웠으면 이미 해금된 것. 7레벨 조건은 7레벨 판에서만 찬다
    if (r) { const [have, need, unit] = r, okL = S.lv >= c.ul, ok = have >= need && okL; k = ok ? 'y' : 'n'; s = `${ok ? '이 판이면 가능' : '아직 부족'}${unit ? ` (${have}/${need}${unit})` : ''}${okL ? '' : ', ' + c.ul + '레벨 필요'}`; }
    return `<li class="${k}"><i></i><div><b>${esc(c.n)}</b> <span>${s}</span><div>${sx(esc(c.u))}</div></div></li>`;
  }).join('') + '</ul>' : '');
  const mine = S.note && DECKS.find(d => d.n === S.name), ord = mine ? prio(mine) : (fillOf()?.pr || []).map(k => S.u.find(x => x.c === k)).filter(x => x?.i.length > 2);
  html($('ord'), ord.length > 1 ? '<h2>3신기 우선순위</h2><ol>' + ord.map((x, i) => `<li data-on="${x.c}"><b>${i + 1}</b>${face(x.c)}<span>${esc(CH[x.c].n)}</span><em class="its">${x.i.map(k => `<i data-si="${k}">${icon(k)}</i>`).join('')}</em></li>`).join('') + '</ol>' : '');
  const kin = !S.w && mine?.kin || [];
  html($('kin'), kin.length ? '<h2>비슷한 초반</h2>' + kin.map(([i, n]) => { const d = DECKS[i]; return `<button class="deck" data-kin="${i}">${badge(d)}<span>${esc(d.n)}${faces(main(d.u))}</span><small>${n}명 같음</small></button>`; }).join('') : '');
}
// ---- 덱 빌더 ---- (판에 놓은 챔피언은 빼지 않고, 특성이 잘 켜지고 추천 덱에서 자주 같이 쓰이는 챔피언을 고른다)
const kinOf = k => CH[k].n.split('(')[0]; let book = null; const fills = new Map(); // fills: 빌더가 채운 조합들. 되돌려도 이어서 쓸 수 있게 기억한다
const nearBoards = () => { // 추천 덱의 초반(5레벨), 중반(6·7레벨), 최종(7~10레벨) 판을 모아, 지금 레벨에 가까운 판일수록 크게 친다
  const L = Math.max(5, Math.min(10, S.lv)); if (book?.d === DECKS && book.L === L) return book;
  const all = book?.d === DECKS ? book.all : DECKS.flatMap(d => {
    const h = prio(d), main = h.find(x => CH[x.c].g === 'R') || h.find(x => x.p > 13), flip = main && main.p % 7 < 3, f = fromDeck(d); // 주력 딜러가 늘 오른쪽에 오게 맞춘다
    return [...(f.st || []).filter(Boolean), {lv: f.lv, u: f.u}].map(b => ({lv: b.lv, cs: new Set(b.u.map(x => x.c)), u: b.u.map(x => ({...x, p: flip ? x.p + 6 - x.p % 7 * 2 : x.p}))}));
  });
  book = {d: DECKS, L, all, sum: 0, n: {}, two: {}, m: {}};
  for (const b of all) { const w = [1, .6, .2][Math.abs(b.lv - L)] || .03, l = [...b.cs]; book.sum += w;
    for (const x of l) { book.n[x] = (book.n[x] || 0) + w; const o = book.two[x] ||= {}; for (const y of l) if (x !== y) o[y] = (o[y] || 0) + w; }
    for (const x of b.u) { const o = book.m[x.c] ||= {n: 0, kit: [], at: []}; o.n += w; o.at.push({p: x.p, w}); if (x.i.length > 2 && x.i.every(k => IT[k].y === 'normal' && !IT[k].crown && !IT[k].thief)) o.kit.push({i: x.i, cs: b.cs, s: x.s, w}); } }
  return book;
};
const loreOf = k => nearBoards().m[k] || {n: 0, kit: [], at: []};
const together = (a, b) => { const o = nearBoards(); return (o.two[a]?.[b] || 0) / (Math.sqrt((o.n[a] || 0) * (o.n[b] || 0)) + .8); }; // 이 레벨쯤에서 둘이 같이 나오는 정도. 어디에나 끼는 챔피언이 유리하지 않게 나눈다
const CAP = {4: [3, 2, 1, 0, 0], 5: [3, 3, 2, 0, 0], 6: [3, 3, 4, 0, 0], 7: [3, 3, 5, 2, 0], 8: [2, 3, 4, 4, 2], 9: [2, 2, 4, 5, 4], 10: [1, 2, 4, 5, 5]}; // 레벨마다 한 판에 나오는 코스트별 최대 인원. 우리 배치 123판에서 셌다
const worth = (u, base = u) => { // 이 조합이 지금 레벨에서 얼마나 좋은지
  const n = {}, w = {bronze: 1, silver: 1.3, gold: 1.6}, by = [0, 0, 0, 0, 0], o = nearBoards(), L = S.lv; let v = 0, tank = 0, back = 0;
  for (const x of u) { const c = CH[x.c]; for (const t of x.i.length ? traitsOf(x) : c.t) n[t] = (n[t] || 0) + (TR[t]?.star ? x.s / 2 : 1); if (c.g === 'T') tank++; else if (c.g === 'R') back++; if (c.c < 6) by[c.c - 1]++; v += Math.min(1, (o.n[x.c] || 0) / o.sum * 6) * .35 + c.c * (L > 8 ? .45 : L > 7 ? .34 : L > 6 ? .2 : .12); }
  for (const k in n) { const s = TR[k]?.s; if (!s?.length) continue; const h = TR[k].star ? 2 : 1, on = s.filter(a => a[0] / h <= n[k]).at(-1), up = s.find(a => a[0] / h > n[k]); if (s.length === 1 && s[0][0] === 1) { v += .8; continue; } if (on) v += on[0] / h * (w[on[1]] || 1.6); if (up) v += .25 * (n[k] - (on ? on[0] / h : 0)) / (up[0] / h); }
  let m = 0, a = 0; for (let i = 0; i < u.length; i++) for (let j = 0; j < i; j++) m += together(u[i].c, u[j].c); if (u.length > 1) v += m / (u.length - 1) * 3;
  const mine = new Set(base.map(x => x.c)); for (const x of u) if (!mine.has(x.c)) for (const c of mine) a += together(x.c, c) / mine.size; v += a * 2.2; // 직접 고른 챔피언과 맞는 쪽으로
  CAP[Math.max(4, Math.min(10, L))].forEach((c, i) => { v -= Math.max(0, by[i] - c) * 1.6; });
  return v - Math.max(0, Math.round(u.length * .42) - tank) * 1.4 - Math.max(0, Math.min(2, u.length / 3 | 0) - back) * 1.2;
};
const pool = (u = S.u) => CHAMPS.filter(c => c.c && c.c <= (S.lv > 7 ? 5 : S.lv > 6 ? 4 : 3) && (c.ul || 0) <= S.lv && c.z === 1 && !u.some(x => kinOf(x.c) === kinOf(c.k))).map(c => ({c: c.k, s: S.lv < 8 && c.c > (S.lv < 6 ? 2 : 3) ? 1 : 2, i: []}));
const shut = (x, u) => { const c = CH[x.c]; if (!c.u) return 0; const r = unlock(c, u.filter(y => y !== x)); return r ? r[0] < r[1] ? 4 : 0 : slow(c) ? 1.5 : .5; }; // 해금이 안 되는 챔피언은 뒤로
const roomLeft = (u = S.u) => S.lv + u.reduce((a, x) => a + x.i.filter(k => IT[k].crown).length, 0) - u.reduce((a, x) => a + size(x), 0);
function suggest() { const u = S.u.filter(x => size(x)), v = worth(u); return pool().map(x => ({x, v: worth([...u, x], u) - v - shut(x, u)})).sort((a, b) => b.v - a.v).slice(0, 6).map(({x}) => { // 새로 켜지거나 단계가 오르는 특성도 같이
  const was = Object.fromEntries(calcTraits(u).map(t => [t.k, t.on?.[0] || 0])), up = calcTraits([...u, x]).filter(t => t.on && !t.solo && t.on[0] > (was[t.k] || 0)); return {c: x.c, up}; }); }
// 채운 조합의 아이템과 자리는 비슷한 레벨의 판에서 그 챔피언이 실제로 들던 3신기와 서던 자리를 따른다
const alike = (o, u) => u.filter(x => o.cs.has(x.c)).length; // 그 덱과 몇 명이 겹치나
const kin = (a, b) => CH[a].g === 'T' ? CH[b].g === 'T' : CH[b].g !== 'T' && CH[a].rl.slice(0, 2) === CH[b].rl.slice(0, 2); // 아이템을 물려받을 수 있는 같은 계열(탱커, 주문력 딜러, 공격력 딜러)
function arm(u, mine, had = []) { // 주력 딜러 → 주력 탱커 → 둘째 딜러 순으로 3신기를 채운다. 직접 끼운 아이템은 그대로 둔다
  const live = new Set(calcTraits(u).filter(t => t.on && !t.solo).map(t => t.k)), n = S.lv < 6 ? 1 : S.lv < 8 && !u.some(x => x.s > 2) ? 2 : 3, out = [];
  const v = x => { const o = loreOf(x.c), c = CH[x.c], w = k => (k.s > x.s ? .3 : 1) * k.w, m = o.kit.reduce((a, k) => a + w(k), 0); return (o.n ? m / o.n * 2 + Math.min(2, m) * .4 : -1) + Math.max(0, ...o.kit.map(k => alike(k, u) * w(k))) / u.length * 2.5 + c.c * .4 + x.s - 2 + x.i.length * 1.2 + c.t.filter(t => live.has(t)).length * .3 + (mine.has(x.c) ? .5 : 0) + (had.some(h => h.c === x.c) ? 4 : had.some(h => !u.some(y => y.c === h.c) && kin(h.c, x.c)) ? 2.5 : 0); };
  const fit = x => S.lv < 8 || CH[x.c].c > 2 || x.s > 2 || x.i.length || mine.has(x.c); // 2성인 1·2코에게는 직접 고른 챔피언일 때만 준다
  const pick = f => { const l = u.filter(x => size(x) && !out.includes(x)), x = [x => f(x) && fit(x), fit, ...out.length ? [] : [f, () => 1]].map(g => l.filter(g)).find(l => l.length)?.sort((a, b) => v(b) - v(a))[0]; if (x) out.push(x); }, T = x => CH[x.c].g === 'T';
  for (const f of [x => !T(x), T, x => !T(x)].slice(0, n)) pick(f);
  const left = had.filter(h => !out.some(x => x.c === h.c)); // 낮은 레벨에서 만든 아이템은 그대로 들고, 빠진 챔피언의 것은 같은 역할이 물려받는다
  for (const x of out) { const own = had.find(h => h.c === x.c), at = own || x.i.length ? -1 : left.findIndex(h => kin(h.c, x.c)), h = own || (at >= 0 ? left.splice(at, 1)[0] : null); if (h) x.i = [...h.i]; }
  let burnt = u.some(x => x.i.some(k => IT[k].burn));
  for (const x of out) {
    const kit = loreOf(x.c).kit.slice().sort((a, b) => alike(b, u) * (.3 + b.w) - alike(a, u) * (.3 + a.w) + (burnt ? b.i.some(k => IT[k].burn) ? -2 : 0 : 0) + (burnt && a.i.some(k => IT[k].burn) ? 2 : 0))[0]?.i || [], rest = kit.filter(k => !burnt || !IT[k].burn);
    for (const k of x.i) { const at = rest.indexOf(k); if (at >= 0) rest.splice(at, 1); }
    const more = CH[x.c].i.filter(k => IT[k].y === 'normal' && !kit.includes(k) && !x.i.includes(k)).sort((a, b) => burnt * (IT[a].burn - IT[b].burn)), l = [...rest, ...more];
    x.i = x.i.map(k => { const at = IT[k].y === 'part' ? l.findIndex(m => IT[m].p?.includes(k)) : -1; return at < 0 ? k : l.splice(at, 1)[0]; }); // 끼워 둔 재료는 그 재료로 만드는 아이템으로
    for (const k of l) if (x.i.length < 3 && !deny(x, IT[k])) x.i.push(k);
    burnt ||= x.i.some(k => IT[k].burn);
  }
  return out;
}
const ROWS = {T: [1, .3, -1, -2], F: [.9, .6, -.5, -1], M: [.5, .4, .3, .1], R: [-2, -1, .1, 1]};
function form(u, held, fixed) { // 앞줄은 탱커와 근접, 주력 원거리 딜러는 뒷줄 구석
  const used = new Map(), few = u.filter(x => CH[x.c].g === 'T' || (CH[x.c].g === 'M' && !held.includes(x))).length < 2, put = (x, p) => { x.p = p; used.set(p, x); };
  const kind = x => CH[x.c].g === 'M' && (few || !held.includes(x)) ? 'F' : CH[x.c].g;
  const v = (x, p) => { const r = Math.floor(p / 7), c = p % 7, l = loreOf(x.c).at, k = kind(x), own = l.reduce((a, q) => a + q.w * Math.exp(-1.5 * (r - Math.floor(q.p / 7)) ** 2 - .5 * (c - q.p % 7) ** 2), 0) / (l.reduce((a, q) => a + q.w, 0) || 1) * Math.min(1, .5 + l.length * .25);
    return own * 1.4 + ROWS[k][r] + (k === 'R' ? Math.abs(c - 3) * .05 + (x === held[0] ? (c === 6 ? .7 : c === 0 ? .6 : 0) : 0) : -Math.abs(c - 3) * .06 - Math.max(0, Math.min(9, ...[...used.keys()].filter(q => q < 14).map(q => Math.abs(q % 7 - c))) % 9 - 1) * .25); }; // 앞줄은 서로 붙어 선다
  for (const x of u) if (fixed(x) || !size(x)) { if (!used.has(x.p) && x.p !== undefined) put(x, x.p); }
  const rank = x => held.includes(x) ? held.indexOf(x) : 3 + 'TMR'.indexOf(CH[x.c].g);
  for (const x of u.filter(x => used.get(x.p) !== x).sort((a, b) => rank(a) - rank(b) || CH[b.c].c - CH[a.c].c)) { let to = -1, top = -99; for (let p = 0; p < 28; p++) if (!used.has(p)) { const w = v(x, p); if (w > top) { top = w; to = p; } } if (to >= 0) put(x, to); }
  return u.filter(x => used.get(x.p) === x);
}
const cast = () => S.u.map(x => x.c).sort().join(), armed = () => S.u.some(x => x.i.length > 2), fillOf = () => { const o = fills.get(cast()); return o?.d === DECKS && o.lv === S.lv ? o : null; };
const asIs = o => o && o.sig === JSON.stringify(S.u); // 채운 뒤 손대지 않았는지
function compose(old, had = []) { // 지금 레벨에 맞는 조합들. old: 레벨을 바꾸기 전 조합(되도록 이어 간다)
  const base = S.u.filter(x => size(x)), free = Math.max(0, roomLeft()), l = pool(), was = new Set(old), keep = new Set(had.map(h => h.c)), v = add => worth([...base, ...add], base) + add.reduce((a, x) => a + (keep.has(x.c) ? 3 : was.has(x.c) ? .9 : 0), 0) - had.filter(h => !base.some(x => x.c === h.c) && !add.some(x => kin(h.c, x.c) && CH[x.c].c > 2)).length * 1.5; let beam = [{add: [], v: 0}];
  for (let i = 0; i < free; i++) { const seen = new Map(); for (const b of beam) for (const x of l) if (!b.add.some(y => kinOf(y.c) === kinOf(x.c))) { const add = [...b.add, x], key = add.map(y => y.c).sort().join(); if (!seen.has(key)) seen.set(key, {add, v: v(add)}); } if (!seen.size) break; beam = [...seen.values()].sort((a, b) => b.v - a.v).slice(0, 24); }
  for (const b of beam) b.v -= b.add.reduce((a, x) => a + shut(x, [...base, ...b.add]), 0); beam.sort((a, b) => b.v - a.v);
  const list = []; for (const b of beam) if (list.length < 4 && list.every(o => b.add.filter(x => !o.some(y => y.c === x.c)).length >= Math.min(2, free))) list.push(b.add); return list;
}
function lay(from, list, n, had) { // 추천 덱에서 시작했으면 원래 자리는 지키고, 직접 고른 챔피언이면 다 같이 자리를 새로 잡는다
  const base = copyOf(from), star = base.map(x => x.s), u = [...base, ...copyOf(list[n])], held = arm(u, new Set(base.map(x => x.c)), had);
  if (S.lv < 8) { tame(u, 0, S.lv, S.lv < 6); base.forEach((x, i) => { x.s = star[i]; }); } // 새로 넣는 챔피언은 그 레벨에 나올 만한 별 수로
  S.u = form(u, held, x => S.note && base.length > 3 && base.includes(x)); sel = null; if (fills.size > 60) fills.delete(fills.keys().next().value); fills.set(cast(), {d: DECKS, lv: S.lv, base: copyOf(from), list, n, had, pr: held.map(x => x.c), sig: JSON.stringify(S.u)});
}
function fillUp() {
  const o = fillOf(); if (o && o.list.length > 1) return edit(() => lay(o.base, o.list, (o.n + 1) % o.list.length, o.had)); // 채운 그대로면 다음 조합
  if (roomLeft() < 1 && armed()) return say('빈자리가 없어요'); edit(() => lay(S.u, compose(), 0));
}
const level2 = d => S.by ? goLevel(S.lv + d) : edit(() => { // 채운 그대로 레벨을 바꾸면, 고른 챔피언은 두고 그 레벨 조합으로 이어 간다
  const o = fillOf(), go = asIs(o), old = S.u.map(x => x.c), had = go ? o.pr.map(c => ({c, i: S.u.find(x => x.c === c).i})) : []; S.lv += d; if (!go) return; S.u = copyOf(o.base); lay(S.u, compose(old, had), 0, had);
});
const fold = n => n.split(' ').map(w => { const i = w.indexOf('('), k = i > 0 ? i : w.length > 4 ? Math.ceil(w.length / 2) : 0; return k ? esc(w.slice(0, k)) + '<wbr>' + esc(w.slice(k)) : esc(w); }).join(' '); // 좁은 칸에서 긴 이름이 가운데쯤에서 두 줄로 나뉘게
const sugHTML = () => { const again = fillOf()?.list.length > 1, room = roomLeft(); if (!S.u.length || (room < 1 && !again && armed())) return '';
  return `<div class="row"><h2>덱 빌더</h2><button data-fill>${again ? '다른 조합' : room > 0 ? S.lv + '레벨로 채우기' : '자리·아이템 맞추기'}</button></div>` + (room > 0 ? `<div class="sg6">${suggest().map(o => `<button data-champ="${o.c}" aria-label="${esc(CH[o.c].n)}">${face(o.c)}<small>${fold(CH[o.c].n)}</small><span>${o.up.slice(0, 3).map(t => `<i class="${t.on[1]}" data-tip="${esc(TR[t.k].n)} ${t.on[0]}">${sym(TR[t.k])}</i>`).join('')}</span></button>`).join('')}</div>` : ''); };
const FORM = {D: 'df', C: 'cf', I: 'if'}, seen = {}, PART = ['대검', '곡궁', '지팡이', '눈물', '조끼', '음전', '벨트', '장갑'];
const order = i => { const p = (i.p || IT[baseOf(i.k)]?.p || [i.k]).map(k => IT[k] ? PART.indexOf(short(IT[k])) : -1).sort((a, b) => a - b); return p[0] < 0 ? 999 : p[0] * 9 + (p[1] ?? 0); }; // 같은 재료끼리 모아 놓는다
function show(k) { // 탭 바꾸기: 가는 방향으로 밀려 들어온다
  if (k === tab) return; const o = 'DCIS'; seen[tab] = $('chips').scrollTop; $('chips').style.setProperty('--dx', (o.indexOf(k) > o.indexOf(tab) ? 26 : -26) + 'px'); tab = k; drawChips('enter'); $('chips').scrollTop = seen[k] || 0; if (k === 'I' && matchMedia('(hover:none)').matches && !LS.get('tftb.hold')) { LS.set('tftb.hold', 1); say('꾹 누르면 아이템 설명이 나와요'); } // 폰에서 처음 한 번만
  if (FORM[k]) play($(FORM[k]), [{opacity: 0, translate: '0 6px'}, {opacity: 1, translate: '0 0'}], 340);
}
const drawChips = batch(mode => {
  press($('tabs'), b => b.id === 'tab' + tab); for (const k in FORM) $(FORM[k]).hidden = tab !== k;
  if (tab === 'C') html($('sug'), sugHTML()); $('hint').textContent = tab === 'S' ? whereText : ''; $('hint').hidden = !$('hint').textContent; const box = $('chips'), C = tab === 'C'; box.classList.toggle('wide', tab === 'D' || tab === 'S'); box.classList.toggle('grid', tab === 'I'); box.classList.toggle('named', !!$('qi').value.trim()); let out;
  if (tab === 'D') out = decksHTML(); else if (tab === 'S') out = savedHTML();
  else {
    const raw = $(C ? 'q' : 'qi').value, q = norm(raw), qs = terms(raw), rank = n => q ? like(n, q) : 0;
    const item = (i, w) => like(i.n, w) || like(i.n.replace(/^찬란한 /, ''), w) || like(short(i), w) || isTrait(i.t, w);
    if (C) { ftFace(); press($('fc'), b => +b.dataset.c === cost); } else press($('fi'), b => b.dataset.k === kind && !q);
    const list = C ? find(() => { const who = qs.map(callers); return CHAMPS.filter(c => (!q || rank(c.n) || qs.every((w, i) => who[i].has(c.k) || c.t.some(t => isTrait(t, w)))) && (!cost || (cost < 0 ? !c.c : c.c === cost)) && (!$('ft').value || c.t.includes($('ft').value))); }).sort((a, b) => rank(b.n) - rank(a.n) || (a.c || 9) - (b.c || 9) || a.n.localeCompare(b.n, 'ko')) // 이름이 맞는 챔피언이 먼저
      : find(() => ITEMS.filter(i => q ? item(i, q) || qs.every(w => item(i, w)) : i.y === kind)).sort((a, b) => order(a) - order(b) || a.n.localeCompare(b.n, 'ko'));
    out = list.map((x, i) => C ? `<button class="chip" data-champ="${x.k}" style="--i:${Math.min(i, 18)};--c:var(--c${x.c})">${face(x.k)}<span>${esc(x.n)}</span><small>${x.c || ''}</small></button>`
      : ib(x.k, i)).join('') || '<p class="dim">맞는 것이 없어요. 찾는 말이나 거르기를 바꿔 보세요.</p>';
  }
  const fresh = html(box, out); if (tab === 'D') for (const b of box.querySelectorAll('[data-deck]')) { const on = filled() && DECKS[b.dataset.deck].n === S.name; b.classList.toggle('now', on); b.setAttribute('aria-current', on); } if (C) { const on = new Set(S.u.map(x => x.c)); for (const b of box.children) b.classList?.toggle('used', on.has(b.dataset.champ)); }
  if (mode === 'enter' || (fresh && mode === 'filter')) { if (mode === 'filter') { box.style.setProperty('--dx', '0px'); box.scrollTop = 0; } box.classList.remove('enter'); box.offsetWidth; box.classList.add('enter'); } else if (fresh) box.classList.remove('enter');
});
const mini = u => `<svg class="mini" viewBox="0 0 75 38" aria-hidden="true"><use href="#dots"/>${u.map(x => `<circle cx="${col(x.p) * 10 + 5}" cy="${rowOf(x.p) * 9 + 5}" r="${x.i.length > 2 ? 4.2 : 3.3}" style="--k:${CH[x.c].c === 7 ? 'url(#prism)' : `var(--c${CH[x.c].c})`}"/>`).join('')}</svg>`;
const main = u => { const l = u.filter(x => x.i.length > 2); return (l.length > 1 ? l : u.slice().sort((a, b) => b.i.length - a.i.length || CH[b.c].c - CH[a.c].c)).slice(0, 5); };
const short2 = (a, b) => a.own !== b.own ? (a.own ? -1 : 1) : a.t === b.t ? 0 : (a.t ? 'SABCD'.indexOf(a.t) : 9) - (b.t ? 'SABCD'.indexOf(b.t) : 9);
const isNew = d => /^\d{4}-\d\d-\d\d$/.test(d.on) && (new Date(dayKey(new Date())) - new Date(d.on)) / 864e5 < 3; // 올라온 날부터 사흘 동안
function decksHTML() {
  const q = norm($('qd').value), core = d => d.core ??= calcTraits(d.u).filter(t => t.on && !t.solo).slice(0, 2).map(t => t.k), // 덱의 중심 특성 둘
     old = LS.get('tftb.tiers')?.old; let n = 0;
  const card = (d, attr, w) => `<button class="deck" ${attr} style="--i:${Math.min(n++, 16)}">${badge(d)}<span>${esc(d.n)}${faces(main(d.u))}${w ? `<small class="up">${esc(w)}</small>` : ''}</span>${mini(d.u)}</button>`;
  const list = find(() => { const qs = terms($('qd').value).map(w => ({w, who: callers(w)})); return DECKS.map((d, i) => ({...d, i})).filter(d => !q || like(d.n, q) || qs.every(({w, who}) => like(d.n, w) || d.u.some(x => who.has(x.c)) || d.a.some(a => like(a, w)) || core(DECKS[d.i]).some(t => isTrait(t, w)))); }).sort(short2);
  const made = list.map((d, j) => { const was = d.t && old ? old.m[d.n] : d.t; return (d.own !== list[j - 1]?.own && list[0].own ? `<h3 class="cap">${d.own ? '코치 덱<small>매일 공부해서 업데이트</small>' : '롤체지지'}</h3>` : '') + card(d, `data-deck="${d.i}"`, isNew(d) ? `${+d.on.slice(5, 7)}/${+d.on.slice(8)} 추가` : was === d.t ? '' : was ? `${old.d.slice(5).replace('-', '/')}엔 ${was}등급` : ''); }).join('');
  return (made || '<p class="dim">맞는 덱이 없어요. 덱, 챔피언, 특성 이름으로 찾아 보세요.</p>');
}
let whereText = '';
function savedHTML() { // 추천 덱처럼 아무 데나 누르면 열린다. 지우기는 휴지통을 누르고 한 번 더
  return saved.map((b, i) => { const n = esc(b.name || '이름 없는 배치'), id = esc(b.id), kill = dead === b.id ? `<button class="rm ask" data-kill="${id}" aria-label="${n} 정말 지우기">지우기</button>` : `<button class="rm" data-kill="${id}" aria-label="${n} 지우기" data-tip="지우기"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>`;
    return `<div class="bd" style="--i:${Math.min(i, 16)}">` + (b.set !== VER.set ? `<div class="old">${n}<small>세트 ${esc(b.set)} 때 만든 배치라 지금은 열 수 없어요.</small></div>`
      : `<button class="deck sv${b.id === S.id ? ' now' : ''}" data-open="${id}"${b.id === S.id ? ' aria-current="true"' : ''}><span>${n}${faces(main(b.u))}<small>${b.lv}레벨, ${b.u.reduce((a, x) => a + size(x), 0)}명${b.st.some(o => o?.u.length) ? `, ${STG.filter((_, i) => b.st[i]?.u.length).join('·')} 포함` : ''}</small></span>${mini(b.u)}</button>`) + kill + '</div>'; }).join('') || '<p class="dim">아직 저장한 배치가 없어요. 판 위의 [저장]을 누르면 여기에 모여요.</p>';
}
const drawSaved = () => { if (tab === 'S') drawChips(); };
const words = () => { // 채팅에 붙여 넣는 글
  const all = [0, 1, 2].map(i => ({t: STG[i], ...(i === S.w ? S : S.st[i])})).filter(b => b.u?.length), L = [`[배치] ${S.name || '이름 없음'}`];
  for (const B of all) { L.push(`${all.length > 1 ? `\n${B.t} ` : ''}(${B.lv}레벨, ${B.u.reduce((a, x) => a + size(x), 0)}명)`);
  for (let r = 0; r < 4; r++) { const u = B.u.filter(x => rowOf(x.p) === r).sort((a, b) => a.p - b.p); if (u.length) L.push(`${r + 1}열: ` + u.map(x => `${CH[x.c].n}(${x.p % 7 + 1}번, ${x.s}성${x.i.length ? ', ' + x.i.map(k => IT[k].n).join(' + ') : ''})`).join(' / ')); }
  L.push('특성: ' + calcTraits(B.u).filter(t => t.on && !t.solo).map(t => TR[t.k].n + ' ' + t.c).join(', ')); }
  return L.join('\n');
};

// ---- 그림 한 장으로 ----
const mix = (c, n, b) => `color-mix(in oklab, ${c} ${n}%, ${b})`;
async function picture() { // 지금 보는 단계를 크게, 나머지 단계는 그 아래에 작게 담는다
  const W = 1200, M = 48, cw = (W - M * 2) / 7.5, ch = (W - M * 2) / 2 * .3077, top = 158, v = getComputedStyle(document.documentElement), tone = n => v.getPropertyValue('--' + n).trim(), F = '"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif';
  const rest = [0, 1, 2].filter(i => i !== S.w && S.st[i]?.u.length).map(i => ({w: i, lv: S.st[i].lv, u: S.st[i].u})), all = [S, ...rest].flatMap(b => b.u), c = document.createElement('canvas'), g = c.getContext('2d'), K = 1.5, name = S.name || '롤체 배치';
  await Promise.all([document.fonts.load('750 46px "Pretendard Variable"', name), document.fonts.load('600 20px "Pretendard Variable"', name + all.map(x => CH[x.c].n).join(''))]).catch(() => {}); if (!cut.c || !cut.i) await crisp();
  const lay = (u, max, f, gap) => { let x = 0, r = 0; g.font = `600 ${f}px ${F}`; const l = calcTraits(u).filter(t => t.on && !t.solo).map(t => { const w = f * 2.55 + g.measureText(`${TR[t.k].n} ${t.c}`).width + gap; if (x && x + w > max + gap) { x = 0; r++; } const o = {t, x, r}; x += w; return o; }); return {l, f, row: f * 2.76, h: l.length ? (r + 1) * f * 2.76 : 0}; }; // 켜진 특성을 줄에 맞춰 놓는다
  const BW = W - M * 2, tall = ch * 3.25 + 46, two = rest.length > 1, sw = two ? (BW - 56) / 2 : BW, k = sw / BW, big = lay(S.u, BW, 21, 26), low = rest.map(b => lay(b.u, sw, two ? 16 : 21, two ? 16 : 26)), y1 = top + tall + big.h + 34, bh = 56 + tall * k + 6; // 아래 칸의 자리와 크기
  const H = (rest.length ? y1 + bh + Math.max(...low.map(l => l.h)) : top + tall + big.h) + 46; c.width = W * K; c.height = H * K; g.scale(K, K); g.imageSmoothingQuality = 'high';
  g.fillStyle = tone('bg'); g.fillRect(0, 0, W, H); const tint = getComputedStyle($('board')).getPropertyValue('--glow').trim() || '#2d2d2f', glow = g.createRadialGradient(W / 2, top + ch * 1.7, 0, W / 2, top + ch * 1.7, 640); glow.addColorStop(0, mix(tint, 54, tone('bg'))); glow.addColorStop(.58, mix(tint, 15, tone('bg'))); glow.addColorStop(1, tone('bg')); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const k0 = cw / 100, cx = p => M + (col(p) * 100 + 50) * k0, cy = p => top + (rowOf(p) * 86.54 + 57.7) * k0, R = 57.7 * k0, hex = (x, y, z) => { g.beginPath(); for (const [a, b] of RH) g.lineTo(x + a * R * z, y + b * R * z); g.closePath(); }, lit = (y, z, ...s) => { const l = g.createLinearGradient(0, y - R * z, 0, y + R * z); s.forEach(([o, c]) => l.addColorStop(o, c)); return l; }, text = (s, x, y, font, color, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
  let fs = 46; do g.font = `750 ${fs}px ${F}`; while (g.measureText(name).width > W - M * 2 && --fs > 20); g.letterSpacing = '-1.6px'; text(name, M, 82, g.font, tone('ink')); g.letterSpacing = '0px'; text([STG[S.w], S.lv + '레벨', S.note?.w].filter(Boolean).join(', '), M, 118, `500 21px ${F}`, tone('dim'));
  const img = (k, key, x, y, w) => { const s = PICS[k], n = s.keys.indexOf(key), q = cut[k].naturalWidth / s.cols; if (n < 0) return false; g.drawImage(cut[k], n % s.cols * q, (n / s.cols | 0) * q, q, q, x, y, w, w); return true; };
  const wall = (x, y, z, d, l, r) => { for (const [e, c] of [[RL, l], [RR, r]]) { g.beginPath(); for (const [a, b] of e) g.lineTo(x + a * R * z, y + b * R * z); for (const [a, b] of e.slice().reverse()) g.lineTo(x + a * R * z, y + b * R * z + d); g.closePath(); g.fillStyle = c; g.fill(); } }; // 블록의 왼쪽과 오른쪽 옆면
  const slab = mix(tint, 5, '#222226'), scene = (u, x, y, k, m = 1) => { // 판 하나. (x, y)에서 k 배로. m: 작은 판에서도 읽히게 별·이름·아이템을 키우는 배수
    g.save(); g.translate(x - M * k, y - top * k); g.scale(k, k);
    for (let p = 0; p < 28; p++) { const x = cx(p), y = cy(p) + TY * k0; wall(x, y, .93, TD * k0, lit(y + R * .7, .5, [0, '#3f3f46'], [1, '#111114']), lit(y + R * .7, .5, [0, '#28282d'], [1, '#0a0a0c'])); hex(x, y, .93); g.fillStyle = slab; g.fill(); g.fillStyle = lit(y, .93, [0, '#ffffff0e'], [1, '#0000001a']); g.fill(); g.strokeStyle = lit(y, .93, [0, '#ffffff57'], [.55, '#ffffff0d']); g.lineWidth = 1.7; g.stroke(); }
    for (const x of u.filter(x => x.i.length > 2 && CH[x.c].g !== 'T' && TINT[x.c] !== undefined)) { const X = cx(x.p), Y = cy(x.p) + R * .62, l = g.createRadialGradient(X, 0, 0, X, 0, cw * .95); l.addColorStop(0, `oklch(.7 .1 ${TINT[x.c]} / .3)`); l.addColorStop(.55, `oklch(.6 .1 ${TINT[x.c]} / .08)`); l.addColorStop(1, `oklch(.6 .1 ${TINT[x.c]} / 0)`); g.save(); g.translate(0, Y); g.scale(1, .62); g.fillStyle = l; g.fillRect(X - cw, -cw, cw * 2, cw * 2); g.restore(); }
    for (const x of u.slice().sort((a, b) => a.p - b.p)) {
      const C = CH[x.c], mid = cx(x.p), y0 = cy(x.p), w = cw * .91, h = ch * .91, Y = y0 - h / 2, big = x.s > 2 && C.c, z = big ? 1.018 : .93; let color = tone('c' + C.c);
      { const l = g.createRadialGradient(mid, 0, 0, mid, 0, w * .6); l.addColorStop(0, '#000000d9'); l.addColorStop(.55, '#00000070'); l.addColorStop(1, '#00000000'); g.save(); g.translate(0, Y + h * .97); g.scale(1, .42); g.fillStyle = l; g.fillRect(mid - w, -w, w * 2, w * 2); g.restore(); }
      wall(mid, y0, z, R * .115, mix(C.c === 7 ? '#8a70f5' : color, 58, '#08080a'), mix(C.c === 7 ? '#8a70f5' : color, 34, '#060608'));
      if (C.c === 7) { color = g.createLinearGradient(mid - w / 2, Y, mid + w / 2, Y + h); [[.16, '#a6ffe9'], [.33, '#79c4ff'], [.5, '#8a70f5'], [.68, '#f08df0'], [.85, '#ebebeb']].forEach(s => color.addColorStop(...s)); } // 7코 프리즘
      if (big) { hex(mid, y0, 1.018); g.fillStyle = color; g.fill(); hex(mid, y0, .963); g.fillStyle = '#0b0b0d'; g.fill(); }
      hex(mid, y0, .93); g.fillStyle = color; g.fill(); hex(mid, y0, .874); g.fillStyle = '#0b0b0d'; g.fill();
      g.save(); hex(mid, y0, .833); g.clip(); g.fillStyle = '#1b1b1e'; g.fillRect(mid - w, Y, w * 2, h); img('c', x.c, mid - h / 2, Y, h); g.fillStyle = lit(y0, .833, [0, '#00000070'], [.3, '#00000000'], [.48, '#00000000'], [.92, '#000000cc']); g.fillRect(mid - w, Y - 4, w * 2, h + 8); g.restore();
      if (C.c) { g.fillStyle = ['', '#fff', '#fff', '#ffd257', '#4dffc3'][x.s]; for (let i = 0; i < x.s; i++) { const sx = mid + (i - (x.s - 1) / 2) * 18 * m, sy = Y + 25 + (m - 1) * 8; g.shadowColor = '#000a'; g.shadowBlur = 4; g.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, q = (j % 2 ? 3.9 : 8.6) * m; g.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); } g.closePath(); g.fill(); } }
      const has = x.i.length; g.shadowColor = '#000'; g.shadowBlur = 5; let q = 21 * m; do g.font = `700 ${q}px ${F}`; while (g.measureText(C.n).width > w * .84 && --q > 11); text(C.n, mid, Y + h * (has ? .665 - (m - 1) * .1 : .82), g.font, '#fff', 'center'); g.shadowBlur = 0;
      x.i.forEach((k, i) => { const z = 31 * m, a = mid + (i - (has - 1) / 2) * (z + 3) - z / 2, b = Y + h * (.71 - (m - 1) * .08); g.save(); g.beginPath(); g.roundRect(a, b, z, z, 7.5); g.clip(); if (!img('i', k, a, b, z)) { g.fillStyle = '#ffb38a'; g.fillRect(a, b, z, z); text(short(IT[k]), a + z / 2, b + 21, `700 13px ${F}`, '#161618', 'center'); } g.restore(); g.beginPath(); g.roundRect(a, b, z, z, 7.5); g.strokeStyle = '#101012'; g.lineWidth = 1.5; g.stroke(); });
    }
    g.restore();
  }, tags = ({l, f, row}, x0, y0) => { for (const {t, x, r} of l) { // 켜진 특성
    const y = y0 + r * row, q = f / 21, s = PICS.t?.[t.k], X = x0 + x; g.fillStyle = {gold: '#efbb4c', silver: '#d7dbe2', bronze: '#c98a60'}[t.on[1]] || '#d7dbe2';
    if (s) { g.save(); g.translate(X + 4 * q, y + 7 * q); g.scale(.6 * q, .6 * q); for (const d of s) g.fill(new Path2D(d.replace(/^!/, '')), d[0] === '!' ? 'evenodd' : 'nonzero'); g.restore(); } else text(TR[t.k].n[0], X + 20 * q, y + 30 * q, `700 ${19 * q}px ${F}`, g.fillStyle, 'center');
    text(`${TR[t.k].n} ${t.c}`, X + 50 * q, y + 31 * q, `600 ${f}px ${F}`, tone('ink'));
  } };
  scene(S.u, M, top, 1); tags(big, M, top + tall);
  rest.forEach((b, i) => { const x = M + i * (sw + 56); g.fillStyle = tone('line') || '#ffffff14'; g.fillRect(x, y1 - 8, sw, 1.2); text(STG[b.w], x, y1 + 32, `700 24px ${F}`, tone('ink')); const w = g.measureText(STG[b.w]).width; text(b.lv + '레벨', x + w + 10, y1 + 32, `500 19px ${F}`, tone('dim')); scene(b.u, x, y1 + 56, k, two ? 1.38 : 1); tags(low[i], x, y1 + bh); });
  text('데이터: 롤체지지. 그림: 라이엇 게임즈.', W - M, H - 20, `400 14px ${F}`, tone('dim'), 'right'); return c;
}
let files = null; // 아티팩트에서는 바깥으로 파일을 줄 때 이 길로만 된다. 못 쓰는 곳이면 단추를 숨긴다
async function snap() {
  $('snap').disabled = true;
  try {
    const blob = await new Promise(async (ok, no) => { try { (await picture()).toBlob(b => b ? ok(b) : no(Error('그림 없음')), 'image/png'); } catch (e) { no(e); } }), filename = `${(S.name || '배치').replace(/[\\/:*?"<>|]/g, ' ').trim()}${S.st.some((b, i) => i !== S.w && b?.u.length) ? '' : ' ' + STG[S.w]}.png`;
    if (files) await files.save({filename, data: blob}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    say('그림을 저장했어요');
  } catch (e) { if (e?.code !== 'declined') say('그림을 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요'); }
  $('snap').disabled = !S.u.length;
}
$('snap').onclick = snap; if (window.claude?.use) window.claude.use('downloads').then(d => { files = d; $('snap').hidden = !d; }).catch(() => {}); else $('snap').hidden = false;

// ---- 저장 ----
const LS = {get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }};
const keep = () => LS.set('tftb.now', S);
const rawBoards = () => (LS.get('tftb.boards') || []).filter(b => typeof b?.id === 'string'); // 지난 세트 배치도 그대로 둔다
const localBoards = () => rawBoards().map(clean);
const where = t => { whereText = t; drawSaved(); };
const doc = b => ({name: b.name, lv: b.lv, u: b.u, w: b.w, st: b.st, by: b.by, m: b.m, set: b.set, note: b.note, at: Date.now()});
const local = b => { if (!LS.set('tftb.boards', [b, ...rawBoards().filter(x => x.id !== b.id)])) throw Error('저장 공간 없음'); if (!db) saved = localBoards(); };
const HERE = '이 브라우저에만 저장돼요.', denied = e => ['invalid_argument', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code);
const off = () => { db = null; saved = localBoards(); where(HERE); };
async function store(b) {
  if (!db) return local(b);
  try { await db.doc(b.id).set(doc(b)); } catch (e) { if (!denied(e)) throw e; off(); local(b); } // 보기만 할 수 있는 사람은 브라우저에 저장한다
}
async function save(asNew) {
  S.name = $('nm').value.trim() || S.name || '새 배치'; if (asNew || !S.id) {
    const was = S.id; S.id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    for (const l of [past, next]) for (let i = l.length; i-- && !l[i].end && l[i].id === was;) l[i].id = S.id; // 되돌린 뒤 다시 저장해도 같은 배치에 저장되게
  }
  $('save').disabled = true;
  try { await store(settle(copyOf(S))); say(`저장했어요: ${S.name}`); play($('tabS'), [{scale: 1}, {scale: 1.14}, {scale: 1}], 420); } catch { say('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요'); }
  draw();
}
async function kill(id) {
  if (dead !== id) { dead = id; drawSaved(); setTimeout(() => { if (dead === id) { dead = null; drawSaved(); } }, 4000); return; }
  dead = null; const card = [...$('chips').children].find(e => e.querySelector(`[data-kill="${id}"]`));
  if (play(card, [{opacity: 1, translate: '0 0'}, {opacity: 0, translate: '-40px 0'}], 240, {fill: 'forwards'})) await new Promise(r => setTimeout(r, 200)); // 움직임이 멈춰 있어도 삭제는 한다
  try { if (db) await db.doc(id).delete(); else { LS.set('tftb.boards', rawBoards().filter(x => x.id !== id)); saved = localBoards(); } if (S.id === id) S.id = null; say('지웠어요'); } catch { $('chips').h = null; say('지우지 못했어요'); }
  draw();
}
const ONLINE = !!window.claude?.use; // 아티팩트로 열었는지. 아티팩트는 바깥 주소를 못 읽어서 매일 아침 넣어 주는 데이터를 쓴다
async function connect() {
  saved = localBoards(); where(HERE); if (!ONLINE) return;
  let d = null, id = null, ok = null; try { d = await window.claude.use('db'); } catch {}
  if (!d) return;
  d.doc('meta/live').onSnapshot(s => { if (s.exists) take(s.data()); }, () => {});
  try { const u = await window.claude.use('user'); id = await u?.id(); ok = await u?.can('data.write'); } catch {}
  if (!id || ok === false) return; // 로그인하지 않았거나 보기만 할 수 있는 사람
  const box = d.collection('data/users/' + id), t = setTimeout(off, 10000); // 자기만 볼 수 있는 자리
  box.onSnapshot(async s => {
    if (s.metadata?.fromCache && !s.docs.length) return; clearTimeout(t); const first = !db; db = box;
    saved = s.docs.map(x => ({...clean({...x.data(), id: x.id}), at: +x.data().at || 0})).sort((a, b) => b.at - a.at); where('나만 볼 수 있고, 다른 기기에서도 보여요.');
    if (first) for (const b of rawBoards()) { // 연결 전에 브라우저에 저장한 것 옮기기. 다 옮긴 것만 브라우저에서 뺀다
      try { if (!s.docs.some(x => x.id === b.id)) await box.doc(b.id).set(doc(b)); LS.set('tftb.boards', rawBoards().filter(x => x.id !== b.id)); } catch (e) { if (denied(e)) { off(); break; } }
    }
  }, () => { clearTimeout(t); off(); });
}

// ---- 누르기 ----
let dragged = false;
const stay = (b, f) => { // 폰·태블릿: 위쪽에 정보가 생기거나 사라져도 누르던 목록은 그 자리에 있게 한다
  if (innerWidth >= 1180) return f(); const el = b.closest('#chips') ? b : b.closest('#pal,#rec') || b, y = el.getBoundingClientRect().top; f(); const to = el.isConnected ? el : $('pal'), d = to === el ? to.getBoundingClientRect().top - y : 0; if (Math.abs(d) >= 1) scrollBy({top: d, behavior: 'instant'});
};
const beside = () => $('dock').getBoundingClientRect().left > $('floor').getBoundingClientRect().left + 100; // 정보가 판 옆에 있나(가로로 눕힌 폰). 그러면 판이 위를 가리지 않는다
const reveal = () => { // 휴대폰: 고른 챔피언의 정보가 위에 붙은 판에 가려져 있으면 보이게 옮긴다. 아이템을 고르는 중이면 그대로 둔다
  if (innerWidth >= 1180 || sel === null || !at(sel) || (tab === 'I' && $('pal').getBoundingClientRect().top < innerHeight - 160)) return;
  const a = $('dock').getBoundingClientRect().top, f = beside() ? 0 : $('floor').getBoundingClientRect().bottom; if (a < f - 4 || a > innerHeight - 160) scrollBy({top: a - f - 8, behavior: calm.matches ? 'auto' : 'smooth'});
};
let tap = null, revT; // 같은 챔피언을 빠르게 두 번 누르면 지운다
$('board').addEventListener('click', e => {
  const el = e.target.closest('.cell'), was = tap; tap = null; if (!el || dragged) return; const p = +el.dataset.p, u = at(p); clearTimeout(revT);
  if (e.detail && u && was && was.u === u.c && was.p === p && (e.detail === 2 || e.timeStamp - was.t < 400)) return drop(p);
  if (moving && sel !== null && at(sel)) { const a = sel; moving = false; if (a === p) draw(); else move(a, p); return; }
  if (u && e.detail) tap = {p, u: u.c, t: e.timeStamp};
  sel = sel === p ? null : p; moving = false; draw(); if (innerWidth < 1180 && tap) revT = setTimeout(reveal, 300); else reveal(); const o = U.find(o => o.p === p); if (o) SND.hit(sel === p ? 'put' + p % 6 : 'fall', 0, {g: sel === p ? .42 : 1, pan: SND.pan(p)}); if (o && sel === p) play(o.el.querySelector('.lift'), [{scale: 1}, {scale: .93}, {scale: 1.04}, {scale: 1}], 360);
});
document.addEventListener('click', e => {
  if (dragged) return; const b = e.target.closest('button'); if (!b) { if (sel !== null && e.target.closest('#stage') && !e.target.closest('#top,textarea')) { sel = null; moving = false; draw(); } return; } const d = b.dataset; // 판 바깥을 누르면 특성으로 돌아간다
  if (d.deck) load(fromDeck(DECKS[+d.deck]));
  else if (d.kin) { const b = fromDeck(DECKS[+d.kin]); load(b.by ? climb(b, b.m[0]) : {...b, ...b.st[0], w: 0, st: [null, b.st[1], {lv: b.lv, u: b.u}]}); }
  else if (d.champ) { const r = b.getBoundingClientRect(), o = $('board').getBoundingClientRect(), w = cells[0].offsetWidth, h = cells[0].offsetHeight; if (!calm.matches && !document.hidden) spawn = `${r.left + Math.min(r.width, w) / 2 - o.left - w / 2}px ${r.top + r.height / 2 - o.top - h / 2}px`; stay(b, () => place(d.champ)); spawn = null; }
  else if ('fill' in d) fillUp();
  else if (d.give) stay(b, () => { from = b.getBoundingClientRect(); give(d.give); from = null; });
  else if (d.w) stage(+d.w);
  else if (d.see) { openT = d.see; sel = null; draw(); if (innerWidth < 1180) rows.get(d.see)?.scrollIntoView({block: 'start', behavior: calm.matches ? 'auto' : 'smooth'}); }
  else if ('close' in d) { sel = null; moving = false; draw(); }
  else if (d.star) edit(() => { at(sel).s = +d.star; });
  else if (d.off) edit(() => { at(sel).i.splice(+d.off, 1); });
  else if ('pick' in d) { show('I'); near(); }
  else if ('move' in d) { moving = !moving; drawUnit(); if (moving) say('옮길 칸을 누르세요'); }
  else if ('del' in d) drop(sel);
  else if (d.t) { openT = openT === d.t ? null : d.t; drawSide(); }
  else if (d.filter) { $('ft').value = d.filter; cost = 0; $('q').value = ''; if (tab === 'C') drawChips('filter'); else show('C'); near(); }
  else if (d.open) load(adopt(saved.find(x => x.id === d.open)), d.open);
  else if (d.kill) kill(d.kill);
  else if (d.c) { cost = +d.c; drawChips('filter'); }
  else if (d.k) { kind = d.k; $('qi').value = ''; drawChips('filter'); }
});
const near = () => { // 고르는 창을 보이는 곳으로 가져온다. 좁은 화면에서는 위에 붙은 배치판 바로 아래에 맞춘다
  const r = $('pal').getBoundingClientRect(), behavior = calm.matches ? 'auto' : 'smooth'; if (innerWidth >= 1180) { if (r.top > innerHeight - 200 || r.top < 0) $('pal').scrollIntoView({block: 'nearest', behavior}); return; }
  const go = r.top - (beside() ? 0 : $('floor').offsetHeight) - 8; if (Math.abs(go) > 8) scrollBy({top: go, behavior});
};
const back = (from, to) => { if (!from.length) return; const {end, ...b} = from.pop(), now = copyOf(S); if (end) now.end = 1; to.push(now); S = b; sel = null; moving = naming = false; draw(); };
$('undo').onclick = () => back(past, next); $('redo').onclick = () => back(next, past);
// 좌우 뒤집기: 줄마다 반 칸씩 어긋나 있어서, 줄마다 따로 뒤집으면 붙어 있던 챔피언이 떨어진다. 같은 축으로 뒤집어 옆자리를 그대로 지킨다.
const flipTo = (p, m) => { const r = rowOf(p), x = (m >> r & 1 ? 7 : 6) - r % 2 - p % 7; return x < 0 || x > 6 ? -1 : r * 7 + x; }; // m: 줄마다 어느 축으로 뒤집을지
const touch = (a, b) => { const r = Math.abs(rowOf(a) - rowOf(b)); return r < 2 && Math.abs(col(a) - col(b)) === (r ? .5 : 1); }, edge = p => Math.min(p % 7, 6 - p % 7);
function mirror(ps) { // 붙어 있던 짝을 가장 많이 지키고, 그다음으로 구석 자리를 지키는 축을 고른다
  const pairs = ps.flatMap((a, i) => ps.slice(i + 1).map((b, j) => [i, i + 1 + j]).filter(([i, j]) => touch(ps[i], ps[j]))); let best = null;
  for (let m = 0; m < 16; m++) { const to = ps.map(p => flipTo(p, m)); if (to.includes(-1)) continue; const lost = pairs.filter(([i, j]) => !touch(to[i], to[j])).length; let v = lost * 100; for (let r = 0; r < 3; r++) if ((m >> r & 1) !== (m >> r + 1 & 1)) v += 10; ps.forEach((p, i) => { if (edge(p) !== edge(to[i])) v += edge(p) && edge(to[i]) ? 1 : 60; }); if (!best || v < best.v) best = {m, v, lost}; }
  return best;
}
const axis = new Map(), sigOf = u => u.map(x => x.p).join(); // 뒤집은 판을 다시 뒤집으면 원래대로
const turn = u => { const s = sigOf(u), b = axis.has(s) ? {m: axis.get(s), lost: 0} : mirror(u.map(x => x.p)); u.forEach(x => { x.p = flipTo(x.p, b.m); }); axis.set(sigOf(u), b.m); return b; };
$('flip').onclick = () => { if (!S.u.length) return; let b; // 추천 덱이면 다른 레벨의 판도 같이 뒤집는다
  edit(() => { b = turn(S.u); if (S.by) for (const u of [...Object.values(S.by), ...S.st.map(s => s?.u)]) if (u?.length) turn(u); if (sel !== null) { sel = flipTo(sel, b.m); if (sel < 0) sel = null; } }); if (b.lost) say(`양쪽 끝이 다 차 있어서 붙어 있던 ${b.lost}쌍은 떨어졌어요`); };
$('clear').onclick = () => { sel = null; edit(() => { S.u = []; if (S.w < 2 && filled()) return; S.id = null; S.name = ''; S.note = null; S.st = [null, null, null]; S.by = S.m = null; }, S.w > 1); }; // 초반과 중반은 그 시기만, 최종은 처음부터 다시
$('lvd').onclick = () => level2(-1); $('lvu').onclick = () => level2(1);
for (const k of 'DCIS') $('tab' + k).onclick = () => show(k);
$('qd').oninput = $('q').oninput = $('qi').oninput = () => drawChips('filter');

// ---- 특성 고르는 창 ---- 고른 특성은 버튼의 value 에 들어 있다
const ftOn = () => $('ftm').classList.contains('on'), ftAll = () => [...$('fto').querySelectorAll('button')];
function ftFace() {
  const v = $('ft').value, t = TR[v], n = t ? t.n : '모든 특성'; html($('ftn'), (t ? `<b>${sym(t)}</b>` : '') + `<span>${esc(n)}</span>`); $('ft').classList.toggle('on', !!t); $('ft').setAttribute('aria-label', `특성으로 거르기, ${n}`);
  for (const b of ftAll()) b.setAttribute('aria-selected', b.value === v);
}
function ftShow(on, keys) {
  if (on !== ftOn()) {
    if (on) { // 아래 자리가 모자라면 휴대폰에서는 판 바로 밑까지 올려서 넓게 편다
      const r = $('ftb').getBoundingClientRect(), small = innerWidth < 1180, h = small && !beside() ? $('floor').offsetHeight : 0; let room = innerHeight - r.bottom - 30;
      if (small) { const up = Math.max(0, Math.min(Math.min(440, innerHeight - h - r.height - 50) - room, r.top - h - 10)); if (up) { scrollBy({top: up, behavior: calm.matches ? 'auto' : 'smooth'}); room += up; } }
      $('fto').style.maxHeight = Math.max(200, Math.min(room, 560)) + 'px'; const b = ftAll().find(b => b.value === $('ft').value); $('fto').scrollTop = b ? b.offsetTop - $('fto').clientHeight / 2 + 22 : 0;
    }
    $('ftm').classList.toggle('on', on); $('ft').setAttribute('aria-expanded', on);
  }
  if (keys) (on ? ftAll().find(b => b.value === $('ft').value) || $('fto').firstChild : $('ft')).focus({preventScroll: true});
}
$('ft').onclick = e => ftShow(!ftOn(), !e.detail);
$('fto').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('ft').value = b.value; ftShow(false, true); drawChips('filter'); };
$('ftb').addEventListener('keydown', e => {
  if (e.target.id === 'q') return; const l = ftAll(), i = l.indexOf(e.target), k = e.key;
  if (!ftOn()) { if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); ftShow(true, true); } return; }
  e.stopPropagation(); if (k === 'Tab') return ftShow(false); if (k === 'Escape') return ftShow(false, true); let to;
  if (i < 0) to = k === 'ArrowDown' ? l[0] : null; else if (k === 'ArrowRight') to = l[i + 1]; else if (k === 'ArrowLeft') to = l[i - 1]; else if (k === 'Home') to = l[0]; else if (k === 'End') to = l[l.length - 1];
  else if (k === 'ArrowDown' || k === 'ArrowUp') { const d = k === 'ArrowDown' ? 1 : -1, y = l[i].offsetTop, rows = l.filter(b => (b.offsetTop - y) * d > 0), ny = d > 0 ? Math.min(...rows.map(b => b.offsetTop)) : Math.max(...rows.map(b => b.offsetTop)); to = rows.filter(b => b.offsetTop === ny).sort((a, b) => Math.abs(a.offsetLeft - l[i].offsetLeft) - Math.abs(b.offsetLeft - l[i].offsetLeft))[0]; }
  else return; e.preventDefault(); to?.focus();
});
document.addEventListener('pointerdown', e => { if (ftOn() && !e.target.closest('#ftm,#ft')) ftShow(false); });
let ftW = innerWidth; addEventListener('resize', () => { if (innerWidth !== ftW) { ftW = innerWidth; ftShow(false); } });
$('nm').onfocus = () => { naming = false; }; // 이름은 한 번 고칠 때마다 되돌리기 한 칸
$('nm').oninput = () => { if (!naming) { remember(); naming = true; $('undo').disabled = false; $('redo').disabled = true; } S.name = $('nm').value; keep(); }; $('nm').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('nm').blur(); };
$('save').onclick = () => save(false); $('saveas').onclick = () => save(true);
$('copy').onclick = async () => { const t = words(); $('txt').value = t; try { await navigator.clipboard.writeText(t); $('txt').hidden = true; say('복사했어요. 채팅에 붙여 넣으면 돼요'); } catch { $('txt').hidden = false; $('txt').select(); say('아래 글을 직접 복사해 주세요'); } };
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[e.key], cell = e.target.closest?.('.cell');
  if (step && cell) { e.preventDefault(); cells[+cell.dataset.p + step]?.focus(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? back(next, past) : back(past, next); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sel !== null && at(sel)) { e.preventDefault(); drop(sel); }
  else if (/^[1-4]$/.test(e.key) && sel !== null && at(sel) && CH[at(sel).c].c) edit(() => { at(sel).s = +e.key; });
  else if (e.key === 'Escape') { sel = null; moving = false; draw(); }
});

const still = () => { document.documentElement.classList.toggle('still', calm.matches); const t = calm.matches ? '움직임 켜기' : '움직임 끄기'; $('motion').dataset.tip = t; $('motion').setAttribute('aria-label', t); };
$('motion').onclick = () => { calm.matches = !calm.matches; try { localStorage.setItem('tftb.still', calm.matches ? '1' : '0'); } catch {} still(); say(calm.matches ? '움직임을 껐어요' : '움직임을 켰어요'); if (calm.matches) { FX.stop(); SND.hush(); } else ready(); }; still();
const loud = () => { const t = SND.on ? '소리 끄기' : '소리 켜기'; $('sound').dataset.tip = t; $('sound').setAttribute('aria-label', t); $('sound').classList.toggle('mute', !SND.on); };
$('sound').onclick = () => { SND.on = !SND.on; try { localStorage.setItem('tftb.sound', SND.on ? '1' : '0'); } catch {} loud(); if (SND.on) SND.hit('put0', 60); }; try { SND.on = localStorage.getItem('tftb.sound') === '1'; } catch {} // 처음에는 꺼져 있고, 켜면 다음에도 켜져 있다
  loud();

// ---- 마우스에 반응하기 ----
document.addEventListener('pointermove', e => { // 카드 위에서 빛이 마우스를 따라온다
  const el = e.target.closest?.('.deck,.chip,.bd'); if (el) { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px'); }
  const s = e.target.closest?.('#side>div'); if (s) { const r = s.getBoundingClientRect(); s.style.setProperty('--mx', e.clientX - r.left + 'px'); s.style.setProperty('--my', e.clientY - r.top + 'px'); }
}, {passive: true});
let segWas = null;
document.addEventListener('pointerover', e => { // 탭에서는 옅은 판이 마우스를 따라 미끄러지고, 목록의 챔피언은 판 위에서도 떠오른다
  if (e.pointerType === 'touch') return; const b = e.target.closest?.('.seg button'), seg = e.target.closest?.('.seg') || null;
  if (segWas && segWas !== seg) segWas.querySelector('.hv')?.classList.remove('on'); segWas = seg;
  if (seg && b) {
    let hv = seg.querySelector('.hv'); if (!hv) { hv = document.createElement('span'); hv.className = 'hv'; seg.prepend(hv); }
    const go = !b.disabled && b.getAttribute('aria-pressed') !== 'true', jump = !hv.classList.contains('on'); if (go) { if (jump) hv.style.transition = 'none'; Object.assign(hv.style, {width: b.offsetWidth + 'px', height: (seg.dataset.full ? seg.clientHeight - b.offsetTop * 2 : b.offsetHeight) + 'px', translate: `${b.offsetLeft}px ${b.offsetTop}px`}); if (jump) { hv.offsetWidth; hv.style.transition = ''; } } hv.classList.toggle('on', go);
  }
  const k = g ? null : e.target.closest?.('#chips [data-champ],#ord [data-on]'), c = k ? k.dataset.champ || k.dataset.on : null; if (c !== hc) { hc = c; dim(); }
});
$('board').addEventListener('pointermove', e => { // 판의 선이 마우스 둘레만 밝아진다
  if (e.pointerType === 'touch') return; const r = $('board').getBoundingClientRect(), hi = $('board').querySelector('.hi'); hi.style.setProperty('--bx', e.clientX - r.left + 'px'); hi.style.setProperty('--by', e.clientY - r.top + 'px'); $('board').classList.add('lit');
  const c = e.target.closest('.cell'), p = c ? +c.dataset.p : -1; overP = p; if (!g?.el) rise(p);
  if (c) { const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height, v = {'--rx': `${((.5 - y) * 26).toFixed(1)}deg`, '--ry': `${((x - .5) * 30).toFixed(1)}deg`, '--gx': `${(x * 100).toFixed(0)}%`, '--gy': `${(y * 70 - 8).toFixed(0)}%`}; const el = U.find(o => o.p === p)?.el; if (el) for (const k in v) el.style.setProperty(k, v[k]); } // 말이 마우스 쪽으로 기운다
  for (const o of U) o.el.classList.toggle('hov', o.p === p && !g?.el);
}, {passive: true});
$('board').addEventListener('pointerleave', () => { $('board').classList.remove('lit'); overP = -1; if (!g?.el) rise(-1); for (const o of U) o.el.classList.remove('hov'); });
document.addEventListener('pointerdown', e => { // 누른 자리에서 물결이 퍼진다
  const b = e.target.closest('button'); if (!b || b.disabled || b.classList.contains('cell') || b.closest('header')) return; const r = b.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'rp'; s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'; if (!play(s, [{scale: 0, opacity: .2}, {scale: r.width / 8, opacity: 0}], 620, {fill: 'forwards'})) return; b.append(s); setTimeout(() => s.remove(), 640);
});
const light = k => { if (hl !== k) { hl = k; dim(); } };
$('traits').addEventListener('pointerover', e => { if (e.pointerType !== 'touch') light(e.target.closest('[data-t]')?.dataset.t || null); }); $('traits').addEventListener('pointerleave', () => light(null)); $('dtr').addEventListener('pointerover', e => { if (e.pointerType !== 'touch') light(e.target.closest('[data-see]')?.dataset.see || null); }); $('dtr').addEventListener('pointerleave', () => light(null)); // 특성에 올리면 그 특성 챔피언만 남는다
$('traits').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) light(e.target.dataset.t || null); }); $('traits').addEventListener('focusout', () => light(null));
const recipe = i => i.p ? `<span class="rc">${i.p.filter(k => IT[k]).map(k => icon(k) + esc(short(IT[k]))).join('<i>+</i>')}</span>` : '';
const card = i => `<b>${esc(i.n)}</b>${recipe(i)}${statHtml(i) ? `<span class="ss">${statHtml(i)}</span>` : ''}${i.more.length ? `<span class="mo">${sx(esc(i.more.join('. ')))}</span>` : ''}`;
const tip = e => { const b = e.target.closest?.('[data-tip],[data-si]'), t = $('tip'), k = b?.dataset.si, h = k && IT[k] ? card(IT[k]) : ''; if (!b || e.pointerType === 'touch' || (k && !h)) return t.classList.remove('on'); t.classList.toggle('stat', !!k); if (k) t.innerHTML = h; else t.textContent = b.dataset.tip; const r = b.getBoundingClientRect(); const side = k && innerWidth >= 1180 && b.closest('.left,.right')?.getBoundingClientRect(), W = t.offsetWidth, H = t.offsetHeight; // 양옆 칸의 아이템 설명은 판 쪽으로 띄워서 옆 아이템을 가리지 않는다
  t.style.translate = side ? `${side.left < 9 ? side.right + 8 : side.left - W - 8}px ${Math.max(8, Math.min(innerHeight - H - 8, r.top + r.height / 2 - H / 2))}px` : `${Math.max(8, Math.min(innerWidth - W - 8, r.left + r.width / 2 - W / 2))}px ${r.top - H < 14 ? r.bottom + 7 : r.top - H - 7}px`; t.classList.add('on'); };
document.addEventListener('pointerover', tip); let tipT; document.addEventListener('click', e => { if (e.target.closest?.('.si') && !e.target.closest('button')) { tip({target: e.target}); clearTimeout(tipT); tipT = setTimeout(() => $('tip').classList.remove('on'), 1600); } }); // 휴대폰에서는 아이콘을 누르면 이름이 뜬다
 document.addEventListener('pointerdown', () => $('tip').classList.remove('on')); document.addEventListener('scroll', () => $('tip').classList.remove('on'), true);
let holdT, held = null; const letGo = () => { clearTimeout(holdT); if (!held) return; held.classList.remove('held'); held = null; setTimeout(() => { dragged = false; }, 60); };
document.addEventListener('pointerdown', e => { // 폰: 꾹 누르면 아이템 설명만 뜨고, 손을 떼도 끼워지지 않는다. 설명은 다음에 누를 때까지 남는다
  letGo(); const b = e.pointerType === 'touch' && e.target.closest('[data-si]'); if (!b) return; const x = e.clientX, y = e.clientY;
  holdT = setTimeout(() => { held = b; dragged = true; b.classList.add('held'); tip({target: b}); navigator.vibrate?.(8); }, 380); b.hx = x; b.hy = y;
});
document.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !held) { const b = e.target.closest?.('[data-si]'); if (b && Math.hypot(e.clientX - b.hx, e.clientY - b.hy) > 9) clearTimeout(holdT); } });
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, letGo); document.addEventListener('contextmenu', e => { if (held || (e.pointerType === 'touch' && e.target.closest?.('[data-si]'))) e.preventDefault(); });
new ResizeObserver(() => document.querySelectorAll('.seg').forEach(thumb)).observe($('pal')); new ResizeObserver(() => thumb($('stars'))).observe($('stars')); document.fonts?.ready.then(() => document.querySelectorAll('.seg').forEach(thumb));

// ---- 끌기 (판 위 챔피언은 손가락으로도, 목록은 마우스로) ----
let g = null;
const under = e => document.elementFromPoint(e.clientX, e.clientY);
const cellAt = e => { // 칸 사이 틈에 놓아도 가장 가까운 칸
  const b = $('board').getBoundingClientRect(), x = e.clientX, y = e.clientY; if (x < b.left || x > b.right || y < b.top || y > b.bottom) return null;
  const d = c => { const r = c.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y); };
  return cells.reduce((a, c) => d(c) < d(a) ? c : a);
};
const mark = el => { cells.forEach(c => c.classList.toggle('over', c === el)); const p = el ? +el.dataset.p : -1; rise(el ? p : overP); for (const o of U) { o.el.classList.toggle('swap', o.p === p && !!g && !g.item && o.p !== g.from); o.el.classList.toggle('want', o.p === p && !!g?.item); } };
const HELD = 72, aim = (d, e) => ({clientX: e.clientX, clientY: e.clientY - (d.up || 0)}); // HELD: 끄는 말은 다른 말의 별·아이템보다도 높이 든다
function raise(e) { // 손가락에 가리지 않게 말을 손가락 위로 띄운다. 놓이는 자리도 보이는 자리다. 조금 움직였을 때는 조금만, 화면 맨 아래에서는 덜 띄운다
  if (e.pointerType !== 'touch' || g.item) return; g.far = Math.max(g.far || 0, Math.hypot(e.clientX - g.x, e.clientY - g.y)); const s = Math.min(1, g.far / 56);
  g.up = Math.min(56, g.h / 2 + 22) * s * s * (3 - 2 * s) * Math.max(0, Math.min(1, (innerHeight - e.clientY) / 60)); g.ty = e.clientY - g.up;
}
function follow() { // 끄는 조각이 살짝 늦게, 기울며 따라온다
  if (!g?.el) return; const k = calm.matches ? 1 : .38, dx = (g.tx - g.cx) * k; g.cx += dx; g.cy += (g.ty - g.cy) * k;
  if (g.item) g.el.style.translate = `${g.cx - g.w / 2}px ${g.cy - g.h * 1.3}px`;
  else { // 화면의 그 자리를 지나는 눈길이 판과 만나는 곳에 그림자를, 높이 HELD 와 만나는 곳에 말을 둔다. 그래서 판이 기울어 있어도 손끝에 붙는다
    const {F, W, H, q, e} = view(), r = F.getBoundingClientRect(), s = q(g.cx - r.left, g.cy - r.top, 0), on = z => { const t = (e.z - z) / (e.z - s.z); return [e.x + (s.x - e.x) * t + W, e.y + (s.y - e.y) * t + H]; }, a = on(4), b = on(4 + HELD), l = g.el.querySelector('.lift').style;
    g.el.style.translate = `${a[0] - g.w / 2}px ${a[1] - g.h / 2}px`; l.setProperty('--dx', `${(b[0] - a[0]).toFixed(1)}px`); l.setProperty('--dy', `${(b[1] - a[1]).toFixed(1)}px`); g.el.style.rotate = calm.matches ? '' : `${Math.max(-13, Math.min(13, dx * .55)).toFixed(1)}deg`; }
  g.raf = requestAnimationFrame(follow);
}
document.addEventListener('pointerdown', e => {
  dragged = false; if (e.button) return; const b = e.target.closest('.cell.on,[data-champ],#chips [data-give],#rec [data-give]'); if (!b) return;
  const cell = b.classList.contains('cell'); if (!cell && e.pointerType === 'touch') return;
  g = {x: e.clientX, y: e.clientY, from: cell ? +b.dataset.p : null, champ: b.dataset.champ, item: b.dataset.give, id: e.pointerId};
});
document.addEventListener('pointermove', e => {
  if (!g || e.pointerId !== g.id) return; g.tx = e.clientX; g.ty = e.clientY;
  if (!g.el) {
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 7) return; dragged = true; if (!g.item) { FX.stop(); SND.hush(); } document.documentElement.classList.add('drg');
    if (g.item) { g.el = document.createElement('div'); g.el.id = 'ghost'; g.el.innerHTML = icon(g.item) + esc(IT[g.item].n); $('board').style.setProperty('--t', tint(g.item)); document.body.append(g.el); }
    else if (g.champ) { g.el = piece(CH[g.champ]); $('units').append(g.el); }
    else g.el = U.find(o => o.p === g.from).el;
    if (!g.item) { g.el.classList.remove('hov', 'in'); g.el.classList.add('drag'); } SND.hit('pick');
    g.w = g.el.offsetWidth; g.h = g.el.offsetHeight; g.cx = e.clientX; g.cy = e.clientY; if (g.from !== null) { const r = cells[g.from].getBoundingClientRect(); g.cx = r.left + r.width / 2; g.cy = r.top + r.height / 2; } follow();
  }
  raise(e); mark(cellAt(aim(g, e)));
});
const end = e => {
  if (!g || e.pointerId !== g.id) return; const d = g; g = null; mark(null); if (!d.el) return; cancelAnimationFrame(d.raf); document.documentElement.classList.remove('drg'); setTimeout(() => { dragged = false; }, 0); d.el.style.rotate = '';
  const c = e.type === 'pointercancel' ? null : cellAt(aim(d, e)), t = under(e), p = c ? +c.dataset.p : null;
  if (d.item) { from = null; d.el.remove(); if (c) give(d.item, p); return; }
  if (d.champ) { if (c) { spawn = d.el.style.translate; d.el.remove(); place(d.champ, p); spawn = null; } else { d.el.classList.add('out'); setTimeout(() => d.el.remove(), 240); } return; }
  d.el.offsetWidth; if (c && p !== d.from) move(d.from, p); else if (!c && e.type !== 'pointercancel' && t?.closest('#pal,.left')) drop(d.from); else { sync(); if (e.type !== 'pointercancel') SND.put([{p: d.from, ms: 90, k: .4}]); }
};
document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
document.addEventListener('dragstart', e => e.preventDefault());

// ---- 시작 ----
const API = 'https://tft.dakgg.io/api/v1/', pick = (o, ks) => Object.fromEntries(ks.filter(k => o[k] !== undefined && o[k] !== null && o[k] !== false).map(k => [k, o[k]]));
const trim = ([c, i, t, g, a]) => { // tft_board_data.py 의 trim 과 같은 모양
  if (c.season !== i.season || c.season !== t.season) throw Error('세트가 서로 다름');
  const ds = g.guideDecks.filter(d => d.data.set === c.season), used = new Set(ds.flatMap(d => d.data.augments || []));
  return {season: c.season, ver: g.guides?.[0]?.name || '', got: Date.now(),
    champions: c.champions.map(x => ({...pick(x, ['key', 'ingameKey', 'name', 'cost', 'traits', 'attackRange', 'role', 'recommendItems', 'unlock', 'health', 'attackDamage', 'attackSpeed', 'armor', 'magicalResistance']), skill: pick(x.skill || {}, ['name', 'desc', 'startingMana', 'skillMana'])})),
    items: i.items.map(x => pick(x, ['key', 'ingameKey', 'name', 'desc', 'compositions', 'affectedTraitKey', 'isNormal', 'isEmblem', 'isRadiant', 'isArtifact', 'isFromItem', 'fromDesc'])),
    traits: t.traits.map(x => pick(x, ['key', 'name', 'desc', 'stats', 'styles'])),
    decks: ds.map(d => ({name: d.name, tier: d.tier, slots: d.data.slots, augments: d.data.augments, biases: (d.data.heartsteelBiases || []).map(b => b.championKey)})),
    augs: Object.fromEntries(a.augments.filter(x => used.has(x.key)).map(x => [x.key, x.name]))};
};
const when = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${p(d.getHours())}:${p(d.getMinutes())}`; };
const dayKey = (d = new Date()) => { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const live = (t, bad) => { $('live').textContent = bad ? t : ''; $('live').hidden = !bad; $('ver').dataset.tip = t; }; // 잘 될 때는 조용히, 못 받았을 때만 글로 알린다
function swap(b) { // 새 데이터로 갈아 끼우기. 만들던 배치는 그대로 둔다
  if (g) return setTimeout(() => swap(b), 400);
  U.forEach(o => { o.i = null; }); // 아이템 이름표가 바뀔 수 있어 다시 그린다
  const was = VER, moved = was.set !== b.ver.set; use(b); // 새 세트면 판을 비운다(저장한 옛 배치를 덮어쓰지 않게)
  if (moved) { S = clean({lv: 8, u: []}); past = []; next = []; sel = null; } else { S = clean(S); const old = b => ({...clean(b), ...(b.end && {end: 1})}); past = past.map(old); next = next.map(old); if (sel !== null && !at(sel)) sel = null; }
  if (!db) saved = localBoards();
  filters(); draw(); if (moved) say(`새 세트(${VER.set})가 시작돼서 판을 비웠어요. 저장한 배치는 그대로 있어요`); else if (was.patch !== VER.patch) say(`패치 ${VER.patch} 데이터로 바뀌었어요`);
}
function fresh(raw, note) { // 새로 받은 데이터를 쓴다
  const b = build(raw), n = new Date(b.ver.got), k = dayKey(n), m = Object.fromEntries(b.decks.filter(d => d.t).map(d => [d.n, d.t])), h = LS.get('tftb.tiers');
  LS.set('tftb.tiers', {cur: {d: k, m}, old: h?.cur ? (h.cur.d === k ? h.old : h.cur) : null}); // 등급 변화 표시용
  swap(b); live(note(b.ver.got));
}
const daily = ms => `롤체지지 ${when(ms)} 데이터예요. 매일 아침 새로 바뀌어요.`;
const unzip = s => new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
async function take(d) { try { if (+d.got > VER.got) fresh(await unzip(d.gz), daily); } catch { live(`새 데이터를 읽지 못해서 ${when(VER.got)} 데이터로 보여주고 있어요.`, true); } }
let busy = false, tried = 0;
async function refresh(hand) {
  if (ONLINE || busy || (!hand && Date.now() - tried < 30 * 60e3)) return; busy = true; tried = Date.now(); $('again').disabled = true; $('again').classList.add('spin'); live('최신 데이터를 받는 중이에요.');
  try {
    const get = async p => { const r = await fetch(API + p, {credentials: 'omit', signal: AbortSignal.timeout(15000)}); if (!r.ok) throw Error(r.status); return r.json(); };
    const raw = trim(await Promise.all(['data/champions?hl=ko', 'data/items?hl=ko', 'data/traits?hl=ko', 'guide-decks?q=live&hl=ko&newSet=1', 'data/augments?hl=ko'].map(get)));
    if (raw.season !== RAW.season) throw 0; // 새 세트는 정식으로 열린 뒤 매일 업데이트로만 바뀐다(PBE 데이터가 먼저 올라와도 그대로)
    fresh(raw, ms => `롤체지지 최신 데이터예요. ${when(ms)}에 받았어요.`); LS.set('tftb.live', raw);
  } catch (e) { live(e === 0 ? `새 세트를 준비하고 있어서 ${when(VER.got)} 데이터로 보여주고 있어요.` : `최신 데이터를 못 받아서 ${when(VER.got)} 데이터로 보여주고 있어요.`, true); }
  busy = false; $('again').disabled = false; $('again').classList.remove('spin');
}
$('again').hidden = ONLINE; if (ONLINE) live(daily(VER.got));
$('again').onclick = () => refresh(true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); setInterval(() => { if (!document.hidden) refresh(); }, 5 * 60e3); // 실제로 받는 것은 30분에 한 번까지
function filters() {
$('ver').textContent = `패치 ${VER.patch}`; const ft = $('ft').value;
const many = Object.fromEntries(TRAITS.map(t => [t.k, CHAMPS.filter(c => c.t.includes(t.k)).length]));
$('fto').innerHTML = '<button role="option" value=""><span>모든 특성</span></button>' + [t => many[t.k] > 1, t => many[t.k] === 1].map((f, i) => (i ? '<h2>고유 특성</h2>' : '') + TRAITS.filter(f).sort((a, b) => a.n.localeCompare(b.n, 'ko')).map(t => `<button role="option" value="${esc(t.k)}"><b>${sym(t)}</b><span>${esc(t.n)}</span></button>`).join('')).join(''); // 챔피언이 한 명뿐인 특성은 아래에 따로 모은다
$('fc').innerHTML = [[0, '전체'], ...[...new Set(CHAMPS.map(c => c.c).filter(Boolean))].sort((a, b) => a - b).map(c => [c, c]), [-1, '소환']].map(([c, n]) => `<button data-c="${c}">${n}</button>`).join('');
$('ft').value = TR[ft] ? ft : ''; ftFace(); $('fi').innerHTML = Object.entries(KINDS).filter(([k]) => ITEMS.some(i => i.y === k)).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('');
}
filters();
{ const c = LS.get('tftb.live'); if (c?.got > RAW.got && c.season === RAW.season && c.champions?.[0]?.skill) try { use(build(c)); filters(); } catch {} } // 지난번에 받은 것이 더 새것이면 그것부터
// 예전에 들어 있던 덱(정리한 배치)은 이어서 열지 않는다
const adopt = b => { const d = !b.by && b.note && DECKS.find(d => d.n === b.name && d.ls?.length), f = d && clean(fromDeck(d)); return f && b.lv === f.m[b.w] && b.st.every((s, i) => !s || s.lv === f.m[i]) ? {...b, by: f.by, m: f.m, st: b.st.map((s, i) => s || (i === b.w ? null : i === f.w ? {lv: f.lv, u: f.u} : f.st[i]))} : b; }; // 레벨별 판이 생기기 전에 열어 둔 추천 덱
const heal = b => { // 예전에 인원을 넘겨 둔 추천 덱은 그 레벨의 원래 배치로 되돌린다. 저장한 배치는 건드리지 않는다
  const d = b.by && b.note && !b.id && DECKS.find(d => d.n === b.name && d.ls?.length), f = d && clean(fromDeck(d)); if (!f) return b;
  const num = u => u.reduce((a, x) => a + size(x), 0), fix = (u, l) => { if (!over(u, l)) return u; const o = climb(f, l).u; return num(u) > num(o) ? copyOf(o) : u; };
  return {...b, u: fix(b.u, b.lv), st: b.st.map(s => s && {...s, u: fix(s.u, s.lv)}), by: Object.fromEntries(Object.entries(b.by).map(([l, u]) => [l, fix(u, +l)]))};
};
const start = d => { const b = d?.u ? d : LS.get('tftb.now') || {...LS.get('tftb.draft'), note: null}; if (b?.u?.length && (!b.set || b.set === VER.set) && !/정리한 배치/.test(JSON.stringify(b.note || ''))) S = heal(adopt(clean(b))); draw('load'); connect(); refresh(); };
if (typeof PICS === 'object') tints();
const ready = () => { if (typeof PICS === 'object' && !calm.matches) FX.warm(PICS.c); }; let bw = 0; setTimeout(() => { bw = $('board').offsetWidth; ready(); }, 600); setTimeout(() => { document.fonts?.load('500 14px "Pretendard Variable"', [...new Set((typeof RAW === 'object' ? JSON.stringify(RAW) : '') + JSON.stringify(DECKS))].join('')).then(() => (window.requestIdleCallback || setTimeout)(() => { // 첫 덱에 나올 글자 모양을 미리 만들어 둔다. 같은 순간에 되돌려서 화면에는 안 보인다
  if (S.u.length || openT || !DECKS.length) return; const u = S.u, n = $('note').innerHTML; S.u = copyOf(DECKS[0].u); drawSide(new Map()); $('note').innerHTML = two(DECKS[0].w || '') + `<div><span>추천 증강</span> ${DECKS[0].a.map(esc).join(', ')}</div>`; $('side').offsetHeight; S.u = u; drawSide(new Map()); $('note').innerHTML = n; })).catch(() => {}); }, 1000); /* 글꼴 조각을 미리 받아 둔다. 덱을 여는 중에 들어오면 글자를 전부 다시 맞추느라 멈춘다 */ addEventListener('resize', () => { const w = $('board').offsetWidth; if (w !== bw) { bw = w; FX.stop(); } clearTimeout(cut.t); cut.t = setTimeout(crisp, 250); }); crisp(); // 장착 효과는 화면이 다 뜬 뒤에 미리 준비한다
window.claude?.hot?.snapshot(() => copyOf(S));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);

{ const E = i => document.getElementById(i), hover = matchMedia('(hover:hover)'); let raf = 0, last = null;
const step = () => { raf = 0; const e = last; if (!e) return; const s = E('stage').getBoundingClientRect(), wide = innerWidth >= 1180;
  if (wide) { Q.ty = Math.max(-1, Math.min(1, (e.clientX - s.left - s.width / 2) / (s.width / 2))) * 7; Q.tx = -Math.max(-1, Math.min(1, (e.clientY - s.top - s.height * .62) / (s.height / 2))) * 6; wake(); }
  const el = e.target.closest?.('.deck,.chip,.slot,.who'); if (el) { const r = el.getBoundingClientRect(); el.style.setProperty('--hx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); el.style.setProperty('--hy', ((e.clientY - r.top) / r.height - .5).toFixed(3)); }
  const box = e.target.closest?.('#chips'), L = [...E('chips').querySelectorAll('.ib')]; if (L.length) { const R = box ? L.map(x => { const r = x.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); }) : []; L.forEach((x, i) => { const n = box ? Math.max(0, 1 - R[i] / 92) ** 1.3 : 0; if (n || x.n) { x.n = n; x.style.setProperty('--n', n.toFixed(3)); x.style.setProperty('--z', n > .6 ? 2 : 0); } }); }
};
document.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || !hover.matches || calm.matches) return; last = e; raf ||= requestAnimationFrame(step); }, {passive: true});
document.documentElement.addEventListener('pointerleave', () => { Q.tx = Q.ty = 0; wake(); });
document.addEventListener('pointerdown', () => setTimeout(wake, 30)); document.addEventListener('pointerup', () => setTimeout(wake, 30));
E('motion').addEventListener('click', () => { Q.x = Q.y = Q.vx = Q.vy = Q.tx = Q.ty = 0; B3.style.transform = ''; });
new MutationObserver(() => { const f = E('dface').firstElementChild; if (f && !calm.matches) play(f, [{transform: 'perspective(480px) rotateY(-100deg) scale(.86)'}, {transform: 'perspective(480px) rotateY(14deg) scale(1.03)', offset: .62}, {transform: 'perspective(480px) rotateY(0)'}], 640); }).observe(E('dface'), {childList: true}); }

}
