import './style.css';

type BilibiliUser = {
  mid: number;
  name: string;
  sex?: string;
  face?: string;
  sign?: string;
  level?: number;
  birthday?: string;
  vip_type?: number;
  vip_status?: number;
  following?: number;
  follower?: number;
  archive_count?: number;
  article_count?: number;
};

type BiliMode = 'userinfo' | 'liveroom' | 'archives' | 'videoinfo' | 'replies';
type ToolMode = 'weather' | 'movie' | 'translate';
type Mode = BiliMode | ToolMode;
type Partition = 'bilibili' | ToolMode;
type ArchiveVideo = { aid?: number; bvid?: string; title?: string; cover?: string; duration?: number; play_count?: number; publish_time?: number };
type Comment = { rpid?: number; like?: number; count?: number; ctime?: number; member?: { uname?: string; avatar?: string }; content?: { message?: string } };
type ApiData = Record<string, unknown>;

const historyKey = 'biliscope.recent-users';
const isGitHubPages = window.location.hostname.endsWith('.github.io');
const apiBaseUrl = import.meta.env.DEV
  ? '/api/bilibili'
  : (import.meta.env.VITE_API_BASE_URL || (isGitHubPages ? '' : '/api/bilibili')).replace(/\/+$/, '');
const form = document.querySelector<HTMLFormElement>('#lookup-form')!;
const input = document.querySelector<HTMLInputElement>('#user-query')!;
const translateInput = document.querySelector<HTMLTextAreaElement>('#translate-input')!;
const submitButton = document.querySelector<HTMLButtonElement>('#lookup-button')!;
const profile = document.querySelector<HTMLElement>('#profile')!;
const dataProfile = document.querySelector<HTMLElement>('#data-profile')!;
const resultBody = document.querySelector<HTMLElement>('#result-body')!;
const message = document.querySelector<HTMLElement>('#message')!;
const recentSection = document.querySelector<HTMLElement>('#recent-section')!;
const recentList = document.querySelector<HTMLElement>('#recent-list')!;
const queryLabel = document.querySelector<HTMLLabelElement>('#query-label')!;
const queryOptions = document.querySelector<HTMLElement>('#query-options')!;
const modeTabs = [...document.querySelectorAll<HTMLButtonElement>('.mode-tab')];
const partitionButtons = [...document.querySelectorAll<HTMLButtonElement>('.partition')];
const eyebrowIndex = document.querySelector<HTMLElement>('#eyebrow-index')!;
const introCopy = document.querySelector<HTMLElement>('#intro-copy')!;
let activeMode: Mode = 'userinfo';
let movieData: ApiData | null = null;

const partitionModes: Record<Partition, Mode[]> = {
  bilibili: ['userinfo', 'liveroom', 'archives', 'videoinfo', 'replies'],
  weather: ['weather'],
  movie: ['movie'],
  translate: ['translate'],
};

const partitionInfo: Record<Partition, { eyebrow: string; description: string }> = {
  bilibili: { eyebrow: '/ BILIBILI', description: '从一个分区开始，查看 B 站创作者与内容的公开数据。' },
  weather: { eyebrow: '/ WEATHER', description: '查询国内外城市的实时天气、气温与气象预警。' },
  movie: { eyebrow: '/ BOX OFFICE', description: '查看当日电影票房大盘、排片场次与影片票房排行。' },
  translate: { eyebrow: '/ TRANSLATE', description: '输入文本并选择目标语言，自动识别源语言进行翻译。' },
};

const modeInfo: Record<Mode, { title: string; description: string; label: string; placeholder: string; button: string; kind: string }> = {
  userinfo: { title: '查找用户', description: '支持 UID 与个人空间链接', label: 'B站 UID 或空间链接', placeholder: '例如 2 或 space.bilibili.com/2', button: '查询资料', kind: 'USER PROFILE' },
  liveroom: { title: '查找直播间', description: '通过主播 UID 或直播间号查询', label: '主播 UID 或直播间号', placeholder: '输入主播 UID 或房间号', button: '查询直播间', kind: 'LIVE ROOM' },
  archives: { title: '查找投稿', description: '浏览用户投稿，可按关键词和播放量筛选', label: 'UP 主 UID', placeholder: '输入 B 站用户 UID', button: '查询投稿', kind: 'CREATOR ARCHIVES' },
  videoinfo: { title: '查找视频', description: '支持 BV 号或 AV 号', label: '视频 BV 号或 AV 号', placeholder: '例如 BV17x411w79F', button: '查询视频', kind: 'VIDEO DETAIL' },
  replies: { title: '查找评论', description: '输入视频 AV 号查看评论区', label: '视频 AV 号（oid）', placeholder: '输入视频 aid / oid', button: '查询评论', kind: 'VIDEO REPLIES' },
  weather: { title: '查询天气', description: '输入城市名称查询实时天气；留空则按服务器出口 IP 定位', label: '城市名称（建议填写）', placeholder: '例如 北京 / Tokyo', button: '查询天气', kind: 'LIVE WEATHER' },
  movie: { title: '实时电影票房', description: '查看当日大盘数据与影片票房排行', label: '', placeholder: '', button: '获取实时票房', kind: 'BOX OFFICE' },
  translate: { title: '文本翻译', description: '自动识别源语言，支持 100 多种目标语言', label: '要翻译的文本', placeholder: '', button: '开始翻译', kind: 'TEXT TRANSLATE' },
};

function renderOptions(mode: Mode): void {
  const templates: Partial<Record<Mode, string>> = {
    liveroom: '<label class="option-field"><span>查询方式</span><select id="query-key"><option value="mid">主播 UID</option><option value="room_id">直播间号</option></select></label>',
    archives: '<label class="option-field"><span>关键词</span><input id="keywords" type="text" placeholder="可留空" /></label><label class="option-field"><span>排序</span><select id="orderby"><option value="pubdate">最新发布</option><option value="views">最多播放</option></select></label><label class="option-field compact"><span>页码</span><input id="pn" type="number" min="1" value="1" /></label><label class="option-field compact"><span>每页</span><input id="ps" type="number" min="1" max="50" value="20" /></label>',
    videoinfo: '<label class="option-field"><span>号码类型</span><select id="query-key"><option value="bvid">BV 号</option><option value="aid">AV 号</option></select></label>',
    replies: '<label class="option-field"><span>排序</span><select id="sort"><option value="time">最新</option><option value="hot">最热</option><option value="like">最多点赞</option><option value="reply">最多回复</option></select></label><label class="option-field compact"><span>页码</span><input id="pn" type="number" min="1" value="1" /></label><label class="option-field compact"><span>每页</span><input id="ps" type="number" min="1" max="20" value="20" /></label>',
    translate: '<label class="option-field"><span>目标语言</span><select id="to-lang"><option value="zh">中文（简体）</option><option value="zh-TW">中文（繁体）</option><option value="en">英语</option><option value="ja">日语</option><option value="ko">韩语</option><option value="fr">法语</option><option value="de">德语</option><option value="es">西班牙语</option><option value="ru">俄语</option><option value="pt">葡萄牙语</option><option value="it">意大利语</option><option value="ar">阿拉伯语</option><option value="th">泰语</option><option value="vi">越南语</option></select></label>',
    movie: '<label class="option-field"><span>片名关键词</span><input id="movie-keyword" type="text" autocomplete="off" placeholder="可留空，例如 沙丘" /></label><label class="option-field"><span>上映状态</span><select id="movie-status"><option value="all">全部</option><option value="released">已上映</option><option value="preview">点映</option><option value="other">首日 / 其他</option></select></label><label class="option-field"><span>上映时长</span><select id="movie-days"><option value="all">不限</option><option value="first">上映首日</option><option value="week">7 天内</option><option value="month">30 天内</option><option value="long">30 天以上</option></select></label><label class="option-field"><span>排序方式</span><select id="movie-sort"><option value="rank">票房排行</option><option value="box_office">综合票房</option><option value="box_office_rate">票房占比</option><option value="show_count">排片场次</option><option value="show_count_rate">排片占比</option><option value="avg_seat_view">上座率</option><option value="avg_show_view">场均人次</option><option value="sum_box_office">累计综合票房</option></select></label><label class="option-field compact"><span>显示数量</span><select id="movie-limit"><option value="12">前 12 部</option><option value="20">前 20 部</option><option value="50">前 50 部</option><option value="0">全部</option></select></label>',
  };
  queryOptions.innerHTML = templates[mode] || '';
  queryOptions.hidden = !templates[mode];
}

function setMode(mode: Mode): void {
  activeMode = mode;
  const info = modeInfo[mode];
  document.querySelector('#lookup-title')!.textContent = info.title;
  document.querySelector('#lookup-description')!.textContent = info.description;
  queryLabel.textContent = info.label;
  queryLabel.htmlFor = mode === 'translate' ? 'translate-input' : 'user-query';
  input.placeholder = info.placeholder;
  input.hidden = mode === 'translate' || mode === 'movie';
  translateInput.hidden = mode !== 'translate';
  form.classList.toggle('no-input', mode === 'movie');
  submitButton.querySelector('.button-label')!.textContent = info.button;
  for (const tab of modeTabs) {
    const selected = tab.dataset.mode === mode;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
  }
  renderOptions(mode);
  recentSection.hidden = mode !== 'userinfo' || getRecent().length === 0;
  profile.hidden = true;
  dataProfile.hidden = true;
  message.hidden = true;
}

function setPartition(partition: Partition): void {
  for (const button of partitionButtons) {
    const selected = button.dataset.partition === partition;
    button.classList.toggle('active', selected);
    if (selected) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  for (const tab of modeTabs) tab.hidden = tab.dataset.partition !== partition;
  eyebrowIndex.textContent = partitionInfo[partition].eyebrow;
  introCopy.textContent = partitionInfo[partition].description;
  input.value = '';
  translateInput.value = '';
  setMode(partitionModes[partition][0]);
}

function parseUid(value: string): string {
  const query = value.trim();
  if (/^\d+$/.test(query)) return query;

  try {
    const url = new URL(query.includes('://') ? query : `https://${query}`);
    if (!url.hostname.endsWith('bilibili.com')) throw new Error('链接不是 B 站个人空间地址');
    const uid = url.pathname.match(/^\/(\d+)(?:\/|$)/)?.[1];
    if (uid) return uid;
  } catch (error) {
    if (error instanceof Error && error.message !== 'Invalid URL' && error.message !== '链接不是 B 站个人空间地址') {
      throw error;
    }
  }

  throw new Error('请输入有效的 UID，或形如 space.bilibili.com/2 的个人空间链接');
}

function formatNumber(value: number | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? new Intl.NumberFormat('zh-CN').format(value) : '-';
}

function readable(value: unknown, fallback = '-'): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

function node(tag: string, className: string, content = ''): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function addMetric(container: HTMLElement, label: string, value: unknown): void {
  const metric = node('div', 'metric');
  metric.append(node('span', '', label), node('strong', '', typeof value === 'number' ? formatNumber(value) : readable(value)));
  container.append(metric);
}

function addImage(container: HTMLElement, source: unknown, className: string, alt: string): void {
  if (typeof source !== 'string' || !source) return;
  const image = document.createElement('img');
  image.className = className;
  image.alt = alt;
  image.loading = 'lazy';
  image.src = source.replace(/^http:/, 'https:');
  image.onerror = () => image.remove();
  container.append(image);
}

function formatDuration(value: unknown): string {
  if (typeof value !== 'number') return '-';
  const minutes = Math.floor(value / 60);
  return `${minutes}:${String(value % 60).padStart(2, '0')}`;
}

function formatDate(value: unknown): string {
  if (typeof value !== 'number' || value <= 0) return '';
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' }).format(new Date(value * 1000));
}

function showMessage(text: string, kind: 'loading' | 'error' = 'loading'): void {
  message.hidden = false;
  message.className = `message ${kind}`;
  message.textContent = text;
}

function renderUser(user: BilibiliUser): void {
  profile.hidden = false;
  dataProfile.hidden = true;
  message.hidden = true;
  document.querySelector('#profile-id')!.textContent = `UID ${user.mid}`;
  document.querySelector('#username')!.textContent = user.name || '未命名用户';
  document.querySelector('#gender')!.textContent = user.sex && user.sex !== '保密' ? user.sex : '';
  document.querySelector('#level')!.textContent = String(user.level ?? 0);
  document.querySelector('#birthday')!.textContent = user.birthday ? `生日 ${user.birthday}` : '';
  document.querySelector('#signature')!.textContent = user.sign?.trim() || '这个用户还没有填写个性签名。';
  document.querySelector('#following')!.textContent = formatNumber(user.following);
  document.querySelector('#followers')!.textContent = formatNumber(user.follower);
  document.querySelector('#archives')!.textContent = formatNumber(user.archive_count);
  document.querySelector('#articles')!.textContent = formatNumber(user.article_count);
  document.querySelector('#updated-at')!.textContent = `查询于 ${new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date())}`;

  const avatar = document.querySelector<HTMLImageElement>('#avatar')!;
  const placeholder = document.querySelector<HTMLElement>('#avatar-placeholder')!;
  avatar.hidden = !user.face;
  placeholder.hidden = Boolean(user.face);
  avatar.src = user.face || '';
  avatar.onerror = () => {
    avatar.hidden = true;
    placeholder.hidden = false;
  };

  const vip = document.querySelector<HTMLElement>('#vip')!;
  vip.hidden = !(user.vip_status && user.vip_type);
}

function renderLive(data: ApiData): void {
  const status = Number(data.live_status);
  const top = node('div', 'data-hero live-hero');
  addImage(top, data.user_cover || data.background, 'hero-cover', '直播间封面');
  const details = node('div', 'hero-copy');
  details.append(node('span', `status-pill ${status === 1 ? 'is-live' : ''}`, status === 1 ? '直播中' : status === 2 ? '轮播中' : '未开播'));
  details.append(node('h2', 'result-title', readable(data.title, '未设置直播标题')));
  details.append(node('p', 'result-description', readable(data.description, '暂无直播间公告')));
  details.append(node('div', 'result-subline', `${readable(data.parent_area_name, '')}${data.area_name ? ` / ${readable(data.area_name)}` : ''}  ·  房间 ${readable(data.room_id)}`));
  top.append(details);
  resultBody.append(top);
  const metrics = node('div', 'metrics');
  addMetric(metrics, '人气值', data.online);
  addMetric(metrics, '粉丝数', data.attention);
  addMetric(metrics, '主播 UID', data.uid);
  const liveTime = typeof data.live_time === 'string' && !data.live_time.startsWith('0000') ? data.live_time : '—';
  addMetric(metrics, '开播时间', liveTime);
  resultBody.append(metrics);
  if (typeof data.tags === 'string' && data.tags) resultBody.append(node('p', 'result-tags', `标签  ${data.tags}`));
}

function openVideo(video: ArchiveVideo): void {
  setMode('videoinfo');
  const key = document.querySelector<HTMLSelectElement>('#query-key')!;
  key.value = video.bvid ? 'bvid' : 'aid';
  input.value = String(video.bvid || video.aid || '');
  void lookup(input.value);
}

function renderArchives(data: ApiData): void {
  const videos = Array.isArray(data.videos) ? data.videos as ArchiveVideo[] : [];
  resultBody.append(node('div', 'list-heading', `${formatNumber(Number(data.total))} 个投稿 · 第 ${readable(data.page, '1')} 页`));
  const list = node('div', 'archive-list');
  for (const video of videos) {
    const item = node('article', 'archive-item');
    addImage(item, video.cover, 'archive-cover', '视频封面');
    const copy = node('div', 'archive-copy');
    copy.append(node('h3', 'archive-title', readable(video.title, '无标题视频')));
    copy.append(node('p', 'archive-meta', `${formatNumber(video.play_count)} 播放  ·  ${formatDuration(video.duration)}  ·  ${formatDate(video.publish_time)}`));
    item.append(copy);
    const button = node('button', 'text-action', '视频详情 ↗') as HTMLButtonElement;
    button.type = 'button';
    button.addEventListener('click', () => openVideo(video));
    item.append(button);
    list.append(item);
  }
  if (videos.length === 0) list.append(node('p', 'empty-result', '没有找到投稿记录。'));
  resultBody.append(list);
}

function renderVideo(data: ApiData): void {
  const owner = data.owner && typeof data.owner === 'object' ? data.owner as ApiData : {};
  const stat = data.stat && typeof data.stat === 'object' ? data.stat as ApiData : {};
  const hero = node('div', 'data-hero video-hero');
  addImage(hero, data.pic, 'video-cover', '视频封面');
  const copy = node('div', 'hero-copy');
  copy.append(node('h2', 'result-title', readable(data.title, '无标题视频')));
  copy.append(node('p', 'result-subline', `${readable(owner.name, '未知 UP 主')}  ·  ${readable(data.bvid)}  ·  ${formatDate(data.pubdate)}`));
  copy.append(node('p', 'result-description', readable(data.desc, '暂无简介')));
  hero.append(copy);
  resultBody.append(hero);
  const metrics = node('div', 'metrics');
  addMetric(metrics, '播放', stat.view);
  addMetric(metrics, '点赞', stat.like);
  addMetric(metrics, '投币', stat.coin);
  addMetric(metrics, '评论', stat.reply);
  resultBody.append(metrics);
  const pages = Array.isArray(data.pages) ? data.pages as ApiData[] : [];
  if (pages.length) {
    resultBody.append(node('h3', 'subsection-title', `分 P · ${pages.length}`));
    const pageList = node('div', 'page-list');
    for (const page of pages) pageList.append(node('div', 'page-row', `${readable(page.page)}  ${readable(page.part)}  ·  ${formatDuration(page.duration)}`));
    resultBody.append(pageList);
  }
}

function renderReplies(data: ApiData): void {
  const page = data.page && typeof data.page === 'object' ? data.page as ApiData : {};
  const replies = Array.isArray(data.replies) ? data.replies as Comment[] : [];
  resultBody.append(node('div', 'list-heading', `${formatNumber(Number(page.count))} 条评论 · 第 ${readable(page.num, '1')} 页`));
  const list = node('div', 'comment-list');
  for (const reply of replies) {
    const item = node('article', 'comment-item');
    addImage(item, reply.member?.avatar, 'comment-avatar', '评论者头像');
    const copy = node('div', 'comment-copy');
    copy.append(node('div', 'comment-byline', `${readable(reply.member?.uname, '匿名用户')}  ·  ${formatDate(reply.ctime)}`));
    copy.append(node('p', 'comment-text', readable(reply.content?.message, '')));
    copy.append(node('div', 'comment-meta', `♡ ${formatNumber(reply.like)}  ·  ${formatNumber(reply.count)} 条回复`));
    item.append(copy);
    list.append(item);
  }
  if (replies.length === 0) list.append(node('p', 'empty-result', '这一页没有评论。'));
  resultBody.append(list);
}

function prepareResultPanel(kind: string): void {
  profile.hidden = true;
  dataProfile.hidden = false;
  message.hidden = true;
  resultBody.replaceChildren();
  document.querySelector('#result-kind')!.textContent = kind;
  document.querySelector('#result-meta')!.textContent = `查询于 ${new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
}

function renderData(mode: Exclude<BiliMode, 'userinfo'>, data: ApiData): void {
  prepareResultPanel(modeInfo[mode].kind);
  if (mode === 'liveroom') renderLive(data);
  if (mode === 'archives') renderArchives(data);
  if (mode === 'videoinfo') renderVideo(data);
  if (mode === 'replies') renderReplies(data);
}

function getRecent(): Array<{ uid: string; name: string }> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(historyKey) || '[]');
    return Array.isArray(value) ? value.filter((item): item is { uid: string; name: string } =>
      typeof item?.uid === 'string' && typeof item?.name === 'string') : [];
  } catch {
    return [];
  }
}

function saveRecent(user: BilibiliUser): void {
  const recent = [{ uid: String(user.mid), name: user.name }, ...getRecent().filter((item) => item.uid !== String(user.mid))].slice(0, 5);
  localStorage.setItem(historyKey, JSON.stringify(recent));
  renderRecent();
}

function renderRecent(): void {
  const recent = getRecent();
  recentSection.hidden = activeMode !== 'userinfo' || recent.length === 0;
  recentList.replaceChildren();
  for (const item of recent) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recent-chip';
    button.textContent = `${item.name} · ${item.uid}`;
    button.addEventListener('click', () => {
      setMode('userinfo');
      input.value = item.uid;
      void lookup(item.uid);
    });
    recentList.append(button);
  }
}

function setBusy(busy: boolean, mode: Mode, busyLabel = '正在查询'): void {
  submitButton.disabled = busy;
  submitButton.querySelector('.button-label')!.textContent = busy ? busyLabel : modeInfo[mode].button;
}

function showError(error: unknown): void {
  profile.hidden = true;
  dataProfile.hidden = true;
  const text = error instanceof TypeError
    ? '无法连接接口。请检查网络，或确认浏览器允许跨域请求。'
    : error instanceof Error ? error.message : '查询失败，请稍后重试';
  showMessage(text, 'error');
}

async function fetchJson(url: string, init?: RequestInit): Promise<ApiData> {
  const response = await fetch(url, init);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const apiError = payload as { message?: string; error?: string } | null;
    throw new Error(apiError?.message || apiError?.error || `接口请求失败（${response.status}）`);
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    const apiError = payload as { message?: string; error?: string } | null;
    throw new Error(apiError?.message || apiError?.error || '接口没有返回有效的数据');
  }
  return payload as ApiData;
}

async function lookup(value: string): Promise<void> {
  if (activeMode === 'weather') return lookupWeather(value);
  if (activeMode === 'movie') return lookupMovie();
  if (activeMode === 'translate') return lookupTranslate(value);
  return lookupBilibili(value, activeMode);
}

async function lookupBilibili(value: string, mode: BiliMode): Promise<void> {
  let paramName = 'uid';
  let paramValue = value.trim();
  const query = new URLSearchParams();
  try {
    if (mode === 'userinfo') {
      paramValue = parseUid(value);
    } else if (mode === 'liveroom' || mode === 'videoinfo') {
      paramName = document.querySelector<HTMLSelectElement>('#query-key')!.value;
      if (mode === 'videoinfo' && paramName === 'aid' && !/^\d+$/.test(paramValue)) throw new Error('AV 号只能填写数字');
      if (mode === 'videoinfo' && paramName === 'bvid' && !/^BV\w+$/i.test(paramValue)) throw new Error('请输入正确的 BV 号');
    } else {
      paramName = mode === 'archives' ? 'mid' : 'oid';
      if (!/^\d+$/.test(paramValue)) throw new Error('请输入纯数字 UID / AV 号');
    }
    if (!paramValue) throw new Error(`请填写${modeInfo[mode].label}`);
  } catch (error) {
    profile.hidden = true;
    dataProfile.hidden = true;
    showMessage(error instanceof Error ? error.message : '输入格式不正确', 'error');
    return;
  }

  query.set(paramName, paramValue);
  for (const name of ['keywords', 'orderby', 'pn', 'ps', 'sort']) {
    const field = document.querySelector<HTMLInputElement | HTMLSelectElement>(`#${name}`);
    if (field && field.value) query.set(name, field.value);
  }

  setBusy(true, mode);
  profile.hidden = true;
  dataProfile.hidden = true;
  showMessage('正在读取公开资料…');
  try {
    if (!apiBaseUrl) throw new Error('线上 API 代理尚未配置。GitHub Pages 是静态托管，请改用 Netlify 同域部署，或为 VITE_API_BASE_URL 配置可用的代理地址。');
    const response = await fetch(`${apiBaseUrl}/${mode}?${query}`, { headers: { Accept: 'application/json' } });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const apiError = payload as { message?: string; error?: string };
      throw new Error(apiError.message || apiError.error || `接口请求失败（${response.status}）`);
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      const apiError = payload as { message?: string; error?: string };
      throw new Error(apiError.message || apiError.error || '接口没有返回有效的用户资料');
    }
    if (mode === 'userinfo') {
      const user = payload as BilibiliUser;
      if (typeof user.mid !== 'number' || typeof user.name !== 'string') throw new Error('接口没有返回有效的用户资料');
      renderUser(user);
      saveRecent(user);
      input.value = paramValue;
    } else {
      renderData(mode, payload as ApiData);
    }
  } catch (error) {
    showError(error);
  } finally {
    setBusy(false, mode);
  }
}

function formatUpdateTime(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return readable(value);
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function renderWeather(data: ApiData): void {
  prepareResultPanel(modeInfo.weather.kind);
  const hero = node('div', 'data-hero weather-hero');
  const temperature = typeof data.temperature === 'number' ? `${data.temperature}°` : readable(data.temperature, '--');
  const temp = node('div', 'weather-temp');
  temp.append(node('strong', '', temperature), node('span', '', readable(data.weather, '未知天气')));
  hero.append(temp);
  const copy = node('div', 'hero-copy');
  const place = [data.province, data.city, data.district].filter((item): item is string => typeof item === 'string' && item.length > 0);
  copy.append(node('h2', 'result-title', [...new Set(place)].join(' / ') || '当前位置'));
  copy.append(node('p', 'result-subline', `${readable(data.wind_direction, '-')} · ${readable(data.wind_power, '-')} · 报告时间 ${readable(data.report_time, '-')}`));
  hero.append(copy);
  resultBody.append(hero);

  const metrics = node('div', 'metrics');
  addMetric(metrics, '温度', typeof data.temperature === 'number' ? `${data.temperature}°C` : '-');
  addMetric(metrics, '湿度', typeof data.humidity === 'number' ? `${data.humidity}%` : '-');
  addMetric(metrics, '风向', data.wind_direction);
  addMetric(metrics, '风力', data.wind_power);
  resultBody.append(metrics);

  const alerts = Array.isArray(data.alerts) ? data.alerts as ApiData[] : [];
  if (alerts.length) {
    resultBody.append(node('h3', 'subsection-title', `气象预警 · ${alerts.length}`));
    const list = node('div', 'alert-list');
    for (const alert of alerts) {
      const item = node('article', 'alert-item');
      const head = node('div', 'alert-head');
      head.append(node('strong', '', readable(alert.title, '气象预警')));
      head.append(node('span', 'alert-tag', `${readable(alert.type, '')}${readable(alert.level, '')}预警`.trim()));
      item.append(head);
      item.append(node('p', '', readable(alert.text, '')));
      list.append(item);
    }
    resultBody.append(list);
  }
}

async function lookupWeather(value: string): Promise<void> {
  if (!import.meta.env.DEV && isGitHubPages) {
    showError(new Error('该分区需要线上 API 代理，请使用 Netlify 站点访问。'));
    return;
  }
  const city = value.trim();
  const query = new URLSearchParams();
  if (city) query.set('city', city);
  setBusy(true, 'weather', '正在查询');
  profile.hidden = true;
  dataProfile.hidden = true;
  showMessage('正在读取实时天气…');
  try {
    const queryString = query.toString();
    const payload = await fetchJson(`/api/weather${queryString ? `?${queryString}` : ''}`, { headers: { Accept: 'application/json' } });
    if (typeof payload.city !== 'string' || typeof payload.weather !== 'string') throw new Error('接口没有返回有效的天气数据');
    renderWeather(payload);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(false, 'weather');
  }
}

type MovieFilters = {
  keyword: string;
  status: string;
  days: string;
  sort: string;
  limit: number;
};

function parseMetric(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string') return 0;
  const text = value.replace(/[,%\s]/g, '');
  const number = parseFloat(text);
  if (!Number.isFinite(number)) return 0;
  if (text.endsWith('亿')) return number * 10000;
  return number;
}

function getMovieFilters(): MovieFilters {
  const keyword = document.querySelector<HTMLInputElement>('#movie-keyword')?.value.trim().toLowerCase() || '';
  const status = document.querySelector<HTMLSelectElement>('#movie-status')?.value || 'all';
  const days = document.querySelector<HTMLSelectElement>('#movie-days')?.value || 'all';
  const sort = document.querySelector<HTMLSelectElement>('#movie-sort')?.value || 'rank';
  const limit = Number(document.querySelector<HTMLSelectElement>('#movie-limit')?.value ?? '12');
  return { keyword, status, days, sort, limit };
}

function matchMovieDays(movie: ApiData, filter: string): boolean {
  if (filter === 'all') return true;
  const days = Number(movie.release_days);
  const hasDays = typeof movie.release_days === 'number' && Number.isFinite(days);
  if (filter === 'first') {
    return (hasDays && days === 0) || (!hasDays && typeof movie.release_info === 'string' && movie.release_info.includes('首日'));
  }
  if (!hasDays) return false;
  if (filter === 'week') return days >= 0 && days <= 7;
  if (filter === 'month') return days >= 0 && days <= 30;
  if (filter === 'long') return days > 30;
  return true;
}

function filterMovies(movies: ApiData[], filters: MovieFilters): ApiData[] {
  const filtered = movies.filter((movie) => {
    const name = typeof movie.movie_name === 'string' ? movie.movie_name.toLowerCase() : '';
    const info = typeof movie.release_info === 'string' ? movie.release_info.toLowerCase() : '';
    if (filters.keyword && !name.includes(filters.keyword) && !info.includes(filters.keyword)) return false;
    if (filters.status !== 'all') {
      const status = typeof movie.release_status === 'string' ? movie.release_status : 'other';
      if (filters.status === 'other' ? status === 'released' || status === 'preview' : status !== filters.status) return false;
    }
    return matchMovieDays(movie, filters.days);
  });

  const sorters: Record<string, (movie: ApiData) => number> = {
    rank: (movie) => Number(movie.rank) || Number.MAX_SAFE_INTEGER,
    box_office: (movie) => parseMetric(movie.box_office),
    box_office_rate: (movie) => parseMetric(movie.box_office_rate),
    show_count: (movie) => parseMetric(movie.show_count),
    show_count_rate: (movie) => parseMetric(movie.show_count_rate),
    avg_seat_view: (movie) => parseMetric(movie.avg_seat_view),
    avg_show_view: (movie) => parseMetric(movie.avg_show_view),
    sum_box_office: (movie) => parseMetric(movie.sum_box_office),
  };
  const sorter = sorters[filters.sort] || sorters.rank;
  return [...filtered].sort((a, b) => {
    if (filters.sort === 'rank') return sorter(a) - sorter(b);
    return sorter(b) - sorter(a) || (Number(a.rank) || 0) - (Number(b.rank) || 0);
  });
}

function renderMovie(data: ApiData): void {
  prepareResultPanel(modeInfo.movie.kind);
  const market = data.market && typeof data.market === 'object' ? data.market as ApiData : {};
  const movies = Array.isArray(data.list) ? data.list as ApiData[] : [];
  const filters = getMovieFilters();
  const filtered = filterMovies(movies, filters);
  const shown = filters.limit > 0 ? filtered.slice(0, filters.limit) : filtered;

  const hero = node('div', 'data-hero movie-hero');
  const copy = node('div', 'hero-copy');
  copy.append(node('h2', 'result-title', '实时电影票房大盘'));
  copy.append(node('p', 'result-subline', `数据更新 ${formatUpdateTime(data.update_time)} · 共收录 ${formatNumber(Number(data.total_items) || movies.length)} 部影片`));
  hero.append(copy);
  resultBody.append(hero);

  const metrics = node('div', 'metrics');
  addMetric(metrics, '今日大盘', market.box_office);
  addMetric(metrics, '分账票房', market.split_box_office);
  addMetric(metrics, '排片场次', market.show_count);
  addMetric(metrics, '观影人次', market.view_count);
  resultBody.append(metrics);

  const filteredNote = filtered.length === movies.length ? '' : `，筛选命中 ${filtered.length} 部`;
  resultBody.append(node('div', 'list-heading', `影片票房排行 · 显示 ${shown.length} 部${filteredNote}`));
  const list = node('div', 'movie-list');
  for (const movie of shown) {
    const item = node('article', 'movie-item');
    const rank = Number(movie.rank);
    item.append(node('span', `movie-rank${rank > 0 && rank <= 3 ? ' is-top' : ''}`, readable(movie.rank, '-')));
    const movieCopy = node('div', 'movie-copy');
    const titleRow = node('div', 'movie-title-row');
    titleRow.append(node('h3', 'movie-title', readable(movie.movie_name, '未命名影片')));
    if (typeof movie.release_info === 'string' && movie.release_info) titleRow.append(node('span', 'movie-release', movie.release_info));
    movieCopy.append(titleRow);

    const showCount = typeof movie.show_count === 'number' ? `${formatNumber(movie.show_count)} 场` : readable(movie.show_count);
    const stats = node('div', 'movie-stats');
    const statEntries: Array<[string, string]> = [
      ['综合票房', readable(movie.box_office)],
      ['票房占比', readable(movie.box_office_rate)],
      ['分账票房', readable(movie.split_box_office)],
      ['分账占比', readable(movie.split_box_office_rate)],
      ['排片场次', showCount],
      ['排片占比', readable(movie.show_count_rate)],
      ['上座率', readable(movie.avg_seat_view)],
      ['场均人次', readable(movie.avg_show_view)],
      ['累计票房', readable(movie.sum_box_office)],
    ];
    for (const [label, value] of statEntries) {
      const stat = node('span', 'movie-stat');
      stat.append(node('em', '', label), document.createTextNode(value));
      stats.append(stat);
    }
    movieCopy.append(stats);
    item.append(movieCopy);
    if (typeof movie.detail_url === 'string') {
      try {
        const url = new URL(movie.detail_url);
        if (url.protocol === 'https:' && url.hostname.endsWith('maoyan.com')) {
          const link = node('a', 'text-action movie-link', '猫眼详情 ↗') as HTMLAnchorElement;
          link.href = url.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          item.append(link);
        }
      } catch {
        // Ignore malformed detail URLs from the API.
      }
    }
    list.append(item);
  }
  if (shown.length === 0) {
    list.append(node('p', 'empty-result', movies.length ? '没有符合当前筛选条件的影片，试试放宽条件。' : '暂时没有票房数据。'));
  }
  resultBody.append(list);
}

async function lookupMovie(): Promise<void> {
  if (!import.meta.env.DEV && isGitHubPages) {
    showError(new Error('该分区需要线上 API 代理，请使用 Netlify 站点访问。'));
    return;
  }
  setBusy(true, 'movie', '正在查询');
  profile.hidden = true;
  dataProfile.hidden = true;
  showMessage('正在读取实时票房…');
  try {
    const payload = await fetchJson('/api/movie', { headers: { Accept: 'application/json' } });
    if (!payload.market || typeof payload.market !== 'object' || !Array.isArray(payload.list)) throw new Error('接口没有返回有效的票房数据');
    movieData = payload;
    renderMovie(payload);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(false, 'movie');
  }
}

function renderTranslation(data: ApiData, targetLabel: string): void {
  prepareResultPanel(modeInfo.translate.kind);
  const original = readable(data.text, '');
  const translated = readable(data.translate, '');
  const grid = node('div', 'translate-grid');
  const sourceBox = node('div', 'translate-box');
  sourceBox.append(node('div', 'translate-label', '原文 · 自动检测'), node('p', 'translate-text', original));
  const resultBox = node('div', 'translate-box is-result');
  const resultLabel = node('div', 'translate-label');
  resultLabel.append(node('span', '', `译文 · ${targetLabel}`));
  const copyButton = node('button', 'translate-copy', '复制') as HTMLButtonElement;
  copyButton.type = 'button';
  copyButton.addEventListener('click', () => {
    if (!navigator.clipboard) {
      copyButton.textContent = '复制失败';
      return;
    }
    void navigator.clipboard.writeText(translated).then(() => {
      copyButton.textContent = '已复制';
      window.setTimeout(() => { copyButton.textContent = '复制'; }, 1500);
    }).catch(() => {
      copyButton.textContent = '复制失败';
    });
  });
  resultLabel.append(copyButton);
  resultBox.append(resultLabel, node('p', 'translate-text', translated));
  grid.append(sourceBox, resultBox);
  resultBody.append(grid);
}

async function lookupTranslate(value: string): Promise<void> {
  if (!import.meta.env.DEV && isGitHubPages) {
    showError(new Error('该分区需要线上 API 代理，请使用 Netlify 站点访问。'));
    return;
  }
  const text = value.trim();
  const select = document.querySelector<HTMLSelectElement>('#to-lang');
  const toLang = select?.value || 'zh';
  const targetLabel = select?.selectedOptions[0]?.textContent || toLang;
  if (!text) {
    showError(new Error('请填写要翻译的文本'));
    return;
  }
  if (text.length > 3000) {
    showError(new Error('文本最多 3000 个字符'));
    return;
  }
  setBusy(true, 'translate', '正在翻译');
  profile.hidden = true;
  dataProfile.hidden = true;
  showMessage('正在翻译文本…');
  try {
    const payload = await fetchJson(`/api/translate?to_lang=${encodeURIComponent(toLang)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, to_lang: toLang }),
    });
    if (typeof payload.translate !== 'string') throw new Error('接口没有返回有效的翻译结果');
    renderTranslation(payload, targetLabel);
  } catch (error) {
    showError(error);
  } finally {
    setBusy(false, 'translate');
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void lookup(activeMode === 'translate' ? translateInput.value : input.value);
});

translateInput.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    form.requestSubmit();
  }
});

function rerenderMovie(): void {
  if (activeMode !== 'movie' || !movieData) return;
  renderMovie(movieData);
}

queryOptions.addEventListener('input', rerenderMovie);
queryOptions.addEventListener('change', rerenderMovie);
queryOptions.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.target as HTMLElement | null)?.id === 'movie-keyword') {
    event.preventDefault();
    rerenderMovie();
  }
});

for (const tab of modeTabs) {
  tab.addEventListener('click', () => setMode(tab.dataset.mode as Mode));
}

for (const button of partitionButtons) {
  button.addEventListener('click', () => setPartition(button.dataset.partition as Partition));
}

setPartition('bilibili');
renderRecent();