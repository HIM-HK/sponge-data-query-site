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

type Mode = 'userinfo' | 'liveroom' | 'archives' | 'videoinfo' | 'replies';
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
const submitButton = document.querySelector<HTMLButtonElement>('#lookup-button')!;
const profile = document.querySelector<HTMLElement>('#profile')!;
const dataProfile = document.querySelector<HTMLElement>('#data-profile')!;
const resultBody = document.querySelector<HTMLElement>('#result-body')!;
const message = document.querySelector<HTMLElement>('#message')!;
const recentSection = document.querySelector<HTMLElement>('#recent-section')!;
const recentList = document.querySelector<HTMLElement>('#recent-list')!;
const queryLabel = document.querySelector<HTMLElement>('#query-label')!;
const queryOptions = document.querySelector<HTMLElement>('#query-options')!;
const modeTabs = [...document.querySelectorAll<HTMLButtonElement>('.mode-tab')];
let activeMode: Mode = 'userinfo';

const modeInfo: Record<Mode, { title: string; description: string; label: string; placeholder: string; button: string; kind: string }> = {
  userinfo: { title: '查找用户', description: '支持 UID 与个人空间链接', label: 'B站 UID 或空间链接', placeholder: '例如 2 或 space.bilibili.com/2', button: '查询资料', kind: 'USER PROFILE' },
  liveroom: { title: '查找直播间', description: '通过主播 UID 或直播间号查询', label: '主播 UID 或直播间号', placeholder: '输入主播 UID 或房间号', button: '查询直播间', kind: 'LIVE ROOM' },
  archives: { title: '查找投稿', description: '浏览用户投稿，可按关键词和播放量筛选', label: 'UP 主 UID', placeholder: '输入 B 站用户 UID', button: '查询投稿', kind: 'CREATOR ARCHIVES' },
  videoinfo: { title: '查找视频', description: '支持 BV 号或 AV 号', label: '视频 BV 号或 AV 号', placeholder: '例如 BV17x411w79F', button: '查询视频', kind: 'VIDEO DETAIL' },
  replies: { title: '查找评论', description: '输入视频 AV 号查看评论区', label: '视频 AV 号（oid）', placeholder: '输入视频 aid / oid', button: '查询评论', kind: 'VIDEO REPLIES' },
};

function renderOptions(mode: Mode): void {
  const templates: Partial<Record<Mode, string>> = {
    liveroom: '<label class="option-field"><span>查询方式</span><select id="query-key"><option value="mid">主播 UID</option><option value="room_id">直播间号</option></select></label>',
    archives: '<label class="option-field"><span>关键词</span><input id="keywords" type="text" placeholder="可留空" /></label><label class="option-field"><span>排序</span><select id="orderby"><option value="pubdate">最新发布</option><option value="views">最多播放</option></select></label><label class="option-field compact"><span>页码</span><input id="pn" type="number" min="1" value="1" /></label><label class="option-field compact"><span>每页</span><input id="ps" type="number" min="1" max="50" value="20" /></label>',
    videoinfo: '<label class="option-field"><span>号码类型</span><select id="query-key"><option value="bvid">BV 号</option><option value="aid">AV 号</option></select></label>',
    replies: '<label class="option-field"><span>排序</span><select id="sort"><option value="time">最新</option><option value="hot">最热</option><option value="like">最多点赞</option><option value="reply">最多回复</option></select></label><label class="option-field compact"><span>页码</span><input id="pn" type="number" min="1" value="1" /></label><label class="option-field compact"><span>每页</span><input id="ps" type="number" min="1" max="20" value="20" /></label>',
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
  input.placeholder = info.placeholder;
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

function renderData(mode: Exclude<Mode, 'userinfo'>, data: ApiData): void {
  profile.hidden = true;
  dataProfile.hidden = false;
  message.hidden = true;
  resultBody.replaceChildren();
  document.querySelector('#result-kind')!.textContent = modeInfo[mode].kind;
  document.querySelector('#result-meta')!.textContent = `查询于 ${new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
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

async function lookup(value: string): Promise<void> {
  let paramName = 'uid';
  let paramValue = value.trim();
  const query = new URLSearchParams();
  try {
    if (activeMode === 'userinfo') {
      paramValue = parseUid(value);
    } else if (activeMode === 'liveroom' || activeMode === 'videoinfo') {
      paramName = document.querySelector<HTMLSelectElement>('#query-key')!.value;
      if (activeMode === 'videoinfo' && paramName === 'aid' && !/^\d+$/.test(paramValue)) throw new Error('AV 号只能填写数字');
      if (activeMode === 'videoinfo' && paramName === 'bvid' && !/^BV\w+$/i.test(paramValue)) throw new Error('请输入正确的 BV 号');
    } else {
      paramName = activeMode === 'archives' ? 'mid' : 'oid';
      if (!/^\d+$/.test(paramValue)) throw new Error('请输入纯数字 UID / AV 号');
    }
    if (!paramValue) throw new Error(`请填写${modeInfo[activeMode].label}`);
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

  submitButton.disabled = true;
  submitButton.querySelector('.button-label')!.textContent = '正在查询';
  profile.hidden = true;
  dataProfile.hidden = true;
  showMessage('正在读取公开资料…');
  try {
    if (!apiBaseUrl) throw new Error('线上 API 代理尚未配置。GitHub Pages 是静态托管，请改用 Netlify 同域部署，或为 VITE_API_BASE_URL 配置可用的代理地址。');
    const response = await fetch(`${apiBaseUrl}/${activeMode}?${query}`, { headers: { Accept: 'application/json' } });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const apiError = payload as { message?: string; error?: string };
      throw new Error(apiError.message || apiError.error || `接口请求失败（${response.status}）`);
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      const apiError = payload as { message?: string; error?: string };
      throw new Error(apiError.message || apiError.error || '接口没有返回有效的用户资料');
    }
    if (activeMode === 'userinfo') {
      const user = payload as BilibiliUser;
      if (typeof user.mid !== 'number' || typeof user.name !== 'string') throw new Error('接口没有返回有效的用户资料');
      renderUser(user);
      saveRecent(user);
      input.value = paramValue;
    } else {
      renderData(activeMode, payload as ApiData);
    }
  } catch (error) {
    profile.hidden = true;
    dataProfile.hidden = true;
    const text = error instanceof TypeError
      ? '无法连接接口。请检查网络，或确认浏览器允许跨域请求。'
      : error instanceof Error ? error.message : '查询失败，请稍后重试';
    showMessage(text, 'error');
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector('.button-label')!.textContent = modeInfo[activeMode].button;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void lookup(input.value);
});

for (const tab of modeTabs) {
  tab.addEventListener('click', () => setMode(tab.dataset.mode as Mode));
}

setMode('userinfo');
renderRecent();