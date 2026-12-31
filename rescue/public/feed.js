import { $, app, avatar, esc, icon, exchange, loading, show, request, message, toast, modal } from './ui.js';
import { challenge } from './card.js';

const filters = { new: '최신순', popular: '추천순', mine: '내 글' };
let pageWatcher;
export function stopFeed() {
  pageWatcher?.disconnect();
  pageWatcher = null;
}
function like(post) {
  return `<button class="vote" aria-pressed="${post.liked}" ${post.mine ? 'disabled' : ''}>
      ${icon('heart')}<span>${post.likes}</span><span class="sr-only">개 추천${post.mine ? ' · 내 답변' : post.liked ? ' · 추천 취소' : ' · 추천하기'}</span></button>`;
}
function row(post, rank, minLikes) {
  const { scene, grade } = post;
  return `<article class="post" data-id="${post.id}">
    <div class="row post-top">
      ${rank ? `<span class="rank rank-${rank}" aria-label="${rank}위">${rank}</span>` : ''}
      ${avatar(scene.face)}
      <div class="post-who"><h2>${esc(scene.room)}</h2>
        <small>${post.mine ? '내 답변 · ' : ''}${new Date(post.published).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', timeZone: 'Asia/Seoul' })}</small>
      </div>
      ${post.hidden ? '<b class="tag">검토 중</b>' : !rank && post.likes >= minLikes ? `<b class="award">${icon('cup')} 입성</b>` : ''}
      <button class="manage plain">${post.mine ? '삭제' : '신고'}</button>
    </div>
    ${exchange(scene, post.answer)}
    <details class="judgment">
      <summary>AI ${grade.total}점 <span>한 줄 평 보기</span></summary>
      <p>${esc(grade.reason)}</p>
      <p><b>${esc(scene.who)}의 AI 답장</b> “${esc(grade.comeback)}”</p>
    </details>
    <div class="row post-foot">
      <button class="challenge" data-scene="${scene.id}" data-duel="${post.hidden ? '' : post.id}">${icon('bolt')}나도 이 문제 도전</button>
      ${post.mine && !post.hidden ? `<button class="duel-link plain">${icon('vs')}대결 공유</button>` : ''}
      ${like(post)}
    </div>
  </article>`;
}

export function feed({ info, order = 'new', scene = '', onRemove, go }) {
  stopFeed();
  const hall = order === 'hall',
    minLikes = info.minLikes;
  show(
    hall ? 'hall' : 'feed',
    `<div class="stream">
    <div class="stream-title">
      <h1>${hall ? icon('cup') + '명예의 전당' : '답변 구경'}</h1>
      <p>${
        hall
          ? `추천 ${minLikes}개 이상을 받은 한 줄을 추천순으로 모았어.`
          : `웃긴 한 줄에 하트를 눌러 줘. 추천 ${minLikes}개부터 명예의 전당에 올라가!`
      }</p>
    </div>
    <div class="controls">
      ${
        hall
          ? ''
          : `<div class="orders">${Object.entries(filters)
              .map(
                ([id, label]) => `<button data-order="${id}" aria-pressed="${id === order}">${label}</button>`
              )
              .join('')}</div>`
      }
      <div class="chooser">
        <select id="topic" aria-label="문제별로 보기"><option value="">모든 문제</option>
          ${info.topics
            .map(
              (t, i) => `<option value="${t.id}" ${scene === t.id ? 'selected' : ''}>
           ${i + 1}. ${esc(t.room)} · ${esc(t.sent)}</option>`
            )
            .join('')}
        </select>
        <button class="refresh" aria-label="목록 새로고침">${icon('repeat')}</button>
      </div>
    </div>
    <div id="posts"></div>
    <div id="more" aria-live="polite"></div>
  </div>`,
    { tab: hall ? 'hall' : 'feed' }
  );
  const list = $('#posts'),
    more = $('#more');
  const posts = new Map();
  let busy = false,
    next = null;
  if ('IntersectionObserver' in window) {
    pageWatcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && list.isConnected && next) page();
      },
      { rootMargin: '200px' }
    );
  }
  const refresh = () => go(order, scene);
  $('.refresh').onclick = refresh;
  $('#topic').onchange = e => go(order, e.target.value);
  for (const el of app.querySelectorAll('[data-order]')) el.onclick = () => go(el.dataset.order, scene);

  function empty() {
    const note =
      order === 'mine'
        ? '이 브라우저에서 공개한 답변이 여기에 보여.'
        : hall
          ? `추천 ${minLikes}개를 받은 답변이 생기면 여기에 올라와.`
          : '게임을 하고 마음에 든 한 줄을 직접 공개해 봐.';
    const heading =
      order === 'mine'
        ? '아직 공개한 답변이 없어'
        : hall
          ? '첫 수습왕을 기다리는 중'
          : '아직 올라온 답변이 없어';
    list.innerHTML = `<div class="empty">
      <div class="sticker panic"></div><h2>${heading}</h2><p>${note}</p>
      ${
        hall
          ? '<button class="primary" id="see-all">답변 구경하기</button>'
          : `<button class="primary" data-scene="${scene}">${scene ? '이 문제 도전하기' : '10초 도전 시작'}${icon('arrow')}</button>`
      }
      ${scene ? '<button class="plain" id="clear">모든 문제 보기</button>' : ''}
    </div>`;
    if ($('#see-all')) $('#see-all').onclick = () => go('new', scene);
    if ($('#clear')) $('#clear').onclick = () => go(order, '');
  }
  async function page() {
    if (busy) return;
    busy = true;
    pageWatcher?.unobserve(more);
    more.innerHTML = loading('답변 불러오는 중');
    try {
      const data = await request({ action: 'posts', order, scene, ...(next ? { cursor: next } : {}) }, 'GET');
      if (!list.isConnected) return;
      let html = '';
      for (const post of data.posts) {
        if (posts.has(post.id)) continue;
        posts.set(post.id, post);
        html += row(post, hall ? posts.size : null, minLikes);
      }
      list.insertAdjacentHTML('beforeend', html);
      next = data.next;
      if (!posts.size && !next) empty();
      more.innerHTML = next ? '<button class="alt" id="load-more">답변 더 보기</button>' : '';
      if (next) {
        $('#load-more').onclick = page;
        pageWatcher?.observe(more);
      }
    } catch (e) {
      if (!more.isConnected) return;
      more.innerHTML = `<p>${esc(message(e))}</p><button class="plain">다시 불러오기</button>`;
      more.querySelector('button').onclick = page;
    } finally {
      busy = false;
    }
  }
  function renumber() {
    list.querySelectorAll('.rank').forEach((badge, i) => {
      badge.className = 'rank rank-' + (i + 1);
      badge.textContent = i + 1;
      badge.setAttribute('aria-label', i + 1 + '위');
    });
  }
  function drop(post, el) {
    posts.delete(post.id);
    el.remove();
    if (hall) renumber();
    if (!posts.size) {
      if (next) page();
      else empty();
    }
  }
  list.addEventListener('click', async event => {
    const button = event.target.closest('button'),
      el = button?.closest('article');
    if (!el || button.disabled) return;
    const post = posts.get(el.dataset.id);
    if (button.matches('.duel-link')) challenge(post.scene, { id: post.id, score: post.grade.total });
    if (button.matches('.vote')) {
      button.disabled = true;
      try {
        const result = await request({ action: 'vote', id: post.id, liked: !post.liked });
        if (!el.isConnected) return;
        const newlyListed = post.likes < minLikes && result.hall;
        Object.assign(post, result);
        if (hall && !result.hall) {
          drop(post, el);
          toast('추천을 취소했어. 이 한 줄은 명예의 전당에서 내려갔어.');
          return;
        }
        button.outerHTML = like(post);
        el.querySelector('.vote').focus({ preventScroll: true });
        if (newlyListed) {
          toast('네 추천으로 명예의 전당에 입성했어!');
          el.querySelector('.manage').insertAdjacentHTML(
            'beforebegin',
            `<b class="award">${icon('cup')} 입성</b>`
          );
        } else if (!result.hall) el.querySelector('.award')?.remove();
        if (hall || order === 'popular') {
          // Re-rank visible rows without resetting open details or the scroll position.
          const byLikes = (a, b) =>
            b.likes - a.likes || b.published - a.published || b.id.localeCompare(a.id);
          const sorted = [...posts.values()].sort(byLikes);
          for (const p of sorted) list.append(list.querySelector(`[data-id="${p.id}"]`));
          if (hall) renumber();
          el.querySelector('.vote').focus({ preventScroll: true });
        }
      } catch (error) {
        if (error.code === 'NOT_FOUND') drop(post, el);
        else button.disabled = false;
        toast(message(error));
      }
    }
    if (button.matches('.manage')) {
      const mine = post.mine;
      modal(
        mine ? '이 답변을 삭제할까?' : '신고하고 숨길까?',
        `<p>${mine ? '답변과 받은 추천이 함께 삭제돼. 되돌릴 수 없어.' : '이 답변은 내 목록에서 사라지고 검토 대상으로 접수돼.'}</p>
        <blockquote dir="auto">${esc(post.answer)}</blockquote>`,
        mine ? '삭제하기' : '신고하기',
        async () => {
          button.disabled = true;
          try {
            await request({ action: mine ? 'remove' : 'report', id: post.id });
            if (mine) onRemove(post.id);
            if (el.isConnected) drop(post, el);
            toast(mine ? '답변을 삭제했어.' : '신고를 접수하고 이 답변을 숨겼어.');
          } catch (e) {
            button.disabled = false;
            toast(message(e));
          }
        }
      );
    }
  });
  page();
}
