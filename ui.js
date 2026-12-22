const $ = id=>document.getElementById(id);
const key='suzume.v8';
let state, timer;
try {
    state=JSON.parse(localStorage.getItem(key));
    if (!state) {
        const old=JSON.parse(localStorage.getItem('suzumeGameState'));
        if (old) state={game:migrate(old),total:emptyStats()};
    }
} catch {
    $('warning').textContent='保存データを読み込めませんでした。';
}
state ||= {game:newMatch(),total:emptyStats()};
let g=state.game;

function save() {
    try {
        localStorage.setItem(key,JSON.stringify(state));
    } catch {
        $('warning').textContent='この端末に保存できません。画面を閉じると記録が失われます。';
    }
}

function bird(i) {
    const [bg,cap,wing]=[
        ['#ffd781','#96532f','#683824'],['#a5d9e9','#447497','#2e4e72'],
        ['#ffc4a0','#cc5745','#913e35'],['#bfd79c','#577658','#374e43']
    ][i];
    return `<svg class="bird" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="${bg}"/>
      <path d="M20 40 5 35l11 15 12-1" fill="${wing}"/>
      <path d="M14 42Q19 10 36 12Q53 13 53 35Q55 55 32 55Q16 54 14 42" fill="#fff4de"/>
      <path d="M14 42Q18 19 26 15L24 9l9 4 4-5 1 5Q49 14 52 27Q37 21 32 31L20 46Z" fill="${cap}"/>
      <path d="M30 32Q19 32 13 47Q29 51 36 37Z" fill="${wing}"/>
      <path d="M20 43l7-4m0 5 5-4" stroke="${bg}" stroke-width="2" stroke-linecap="round"/>
      <path d="M51 30l9 4-9 4" fill="#a65a20"/>
      <circle cx="43" cy="30" r="3" fill="#182826"/><circle cx="44" cy="29" r="1" fill="white"/>
      <ellipse cx="41" cy="37" rx="4" ry="2.5" fill="#ffa48a"/>
    </svg>`;
}
$('mark').innerHTML=bird(0);
const tileName=t=>t.type==='souzu'?(t.red?'赤':'')+t.val+'索':t.type==='chun'?'中':'發';
function tile(t,hidden=false) {
    const n=hidden?0:t.type==='souzu'?2*t.val-1+Number(t.red):t.type==='chun'?20:19;
    return `<span class="tile" role="img" aria-label="${hidden?'伏せ牌':tileName(t)}" style="--n:${n}"></span>`;
}
const tiles=hand=>hand.map(t=>tile(t)).join('');
const signed=n=>(n>0?'+':'')+n;
const ended=()=>['end','final'].includes(g.phase);
const mine=()=>g.phase==='play'&&g.currentTurn===0;

function seat(i) {
    const p=g.players[i], active=!ended() && (g.phase==='ron'?i===0:i===g.currentTurn);
    const win=g.result?.wins.find(w=>w.i===i);
    const hand=(win?.hand||p.hand).map((t,k)=>{
        const face=tile(t,i!==0&&!ended());
        return mine()&&i===0?`<button data-drop="${k}" aria-label="${tileName(t)}を捨てる">${face}</button>`:face;
    }).join('');
    const delta=g.result?.delta[i];
    return `<article class="${i?'cpu':'player'} ${active?'active':''}">
      <div class="person">${bird(i)}<div><b>${names[i]}</b> ${g.currentDealer===i?'<em>親</em>':''}
        <small>${i?styles[i]:rank(scoresOf(g),0)+'位'}</small></div></div>
      <div class="score">${p.score}<small> 点</small>${delta?`<small class="${delta>0?'plus':'minus'}">${signed(delta)}</small>`:''}</div>
      <div class="river">${p.discards.map((t,k)=>`<span class="${g.lastDiscard?.from===i && k===p.discards.length-1?'recent':''}">${tile(t)}</span>`).join('')}</div>
      <div class="hand">${hand}</div></article>`;
}

function controls() {
    if (ended()) {
        const r=g.result;
        const summary=r?.wins.length?r.wins.map(w=>names[w.i]+' '+r.kind+' '+w.points+'点').join(' ／ '):r?.kind||'局終了';
        return `<button id="details">${summary} 〉</button><button class="gold" id="next">${g.phase==='final'?'最終結果':'次の局へ'}</button>`;
    }
    if (g.phase==='ron') return `<span>${names[g.lastDiscard.from]}の${tileName(g.lastDiscard.tile)}</span>
        <button id="pass">見逃す</button><button class="gold" id="ron">ロン ${candidates(g).find(w=>!w.i).points}点</button>`;
    if (!mine()) return names[g.currentTurn]+' が考えています…';
    const w=selfWin(g);
    return w.points?`手牌を切って続行もできます<button id="tsumo" class="gold">ツモ ${w.points}点</button>`:'あなたの番です　捨てる牌を選んでください';
}

function render() {
    $('info').innerHTML=`<div><small>対局進行　·　${levels[g.level]}</small><h2>${roundName(g.round)}</h2>
      <div class="progress">${Array.from({length:16},(_,i)=>`<i class="${i<=g.round?'lit':''}"></i>`).join('')}</div></div>
      <div class="wall"><span>ドラ</span>${tile(g.doraTile)}<span>残り</span><strong>${g.deck.length}</strong>枚</div>`;
    $('board').innerHTML=`<div class="labels"><span>対局者</span><span>持ち点</span><span>捨て牌</span><span>手牌</span></div>
      ${[1,2,3,0].map(seat).join('')}<div class="actions" role="status">${controls()}</div>`;
    $('record').innerHTML=`<div class="row"><b>対局ログ</b><button id="history">局履歴 〉</button></div>
      <div class="entries">${g.result?`<button id="show">${g.result.kind}　精算を見る 〉</button>`:''}
      ${g.log.map((e,k)=>`<div><small>${String(g.log.length-k).padStart(2,'0')}</small>${names[e.from]}${tile(e.tile)}${tileName(e.tile)}</div>`).join('')}
      <p>${roundName(g.round)}　親は${names[g.currentDealer]}です</p></div>`;
    schedule();
}
function schedule() {
    clearTimeout(timer);
    if (!$('modal').open && g.phase==='play' && g.currentTurn)
        timer=setTimeout(()=>{cpuTurn(g); update()},800);
}
function update() {
    if (g.phase==='final' && !g.counted && g.stats.games) {
        accumulate(state.total,g.stats);
        g.counted=true;
    }
    save();
    render();
    if (g.phase==='final') results();
}

function openPanel(title,html) {
    clearTimeout(timer);
    $('content').innerHTML='<h2>'+title+'</h2>'+html;
    if (!$('modal').open) $('modal').showModal();
    $('modal').scrollTop=0;
}
$('modal').onclose=schedule;
function historyHTML() {
    return g.history.map(h=>`<div class="row"><small>${roundName(h.round)}</small><span>${h.from===0?'放銃':h.who.map(i=>names[i]).join('・')+h.kind}</span><b>${signed(h.delta)}（${h.score}点）</b></div>`).join('')||'<p>まだ局の記録がありません。</p>';
}
function statsHTML(s,total=false) {
    const best=s.best;
    const percent=n=>s.hands?(100*n/s.hands).toFixed(1)+'%':'—';
    const list=Object.entries({
        ...(total?{'対局数':s.games,'1位':s.first+'回','平均順位':s.games?(s.ranks/s.games).toFixed(2):'—'}:{}),
        '集計局数':s.hands,'和了':s.wins+'回','ツモ / ロン':s.tsumo+' / '+(s.wins-s.tsumo),
        '放銃':s.losses+'回','和了率':percent(s.wins),'放銃率':percent(s.losses),
        '平均和了点':s.wins?(s.points/s.wins).toFixed(1)+'点':'—'
    });
    return `<div class="metrics">${list.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
      <h3>最高得点の手牌</h3>${best?`<b>${best.points}点　${best.kind}</b>　${roundName(best.round)}
      <div class="winning">${tiles(best.hand)}</div><p>${best.yaku.join(' ・ ')}　ドラ ${tileName(best.dora)}</p>`:'<p>和了の記録はまだありません。</p>'}`;
}
function results() {
    const scores=scoresOf(g);
    openPanel('最終結果',`<p>${levels[g.level]}　全16局</p>`+
        [0,1,2,3].sort((a,b)=>scores[b]-scores[a]).map(i=>`<div class="row ${i===0?'plus':''}">${rank(scores,i)}位 ${bird(i)} ${names[i]}<b>${scores[i]}点</b></div>`).join('')+
        (g.partial?'<p>旧版からの再開後に記録した局のみ集計しています。</p>':'')+
        statsHTML(g.stats)+'<details><summary>局ごとの収支</summary>'+historyHTML()+'</details><button class="gold" id="again">もう一戦</button>');
}
function showRound() {
    const r=g.result;
    openPanel(roundName(g.round)+'　'+(r?.kind||'終了'),r?
        (r.from!==null?'<p>放銃　'+names[r.from]+'</p>':'')+
        r.wins.map(w=>`<h3>${names[w.i]}　${w.points}点（受取 ${w.paid}点）</h3><div class="winning">${tiles(w.hand)}</div><p>${w.yaku.join(' ・ ')}</p>`).join('')+
        r.delta.map((d,i)=>`<div class="row">${names[i]}<b>${signed(d)}点</b></div>`).join(''):'旧版の精算記録はありません。');
}
function settings() {
    openPanel('対局設定',`<h3>CPUの強さ</h3>${['手牌の形を優先','待ちと安全度を考慮','点差と放銃リスクをより重視'].map((desc,i)=>
        `<label><input type="radio" name="level" value="${i}" ${i===g.level?'checked':''}> ${levels[i]}　<small>${desc}</small></label>`).join('')}
        <p>ソウは速攻、アカネは高打点、ゲンは守備を重視します。初級では守備判断は行いません。</p>
        <p>${g.phase==='final'?'':'開始すると現在の対局は破棄されます。'}通算戦績は残ります。</p><button class="gold" id="restart">新しい対局を始める</button>`);
}
document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b) return;
    if (mine() && b.hasAttribute('data-drop')) {
        discard(g,Number(b.dataset.drop));
        return update();
    }
    switch (b.id) {
        case 'stats': return openPanel('通算戦績','<p>この端末で終了した対局を集計。旧版から引き継いだ対局の局別成績は再開後のみです。</p>'+statsHTML(state.total,true));
        case 'history': return openPanel('局履歴',historyHTML());
        case 'details': case 'show': return showRound();
        case 'settings': return settings();
        case 'restart': case 'again':
            state.game=g=newMatch(b.id==='again'?g.level:Number(document.querySelector('input[name=level]:checked').value));
            $('modal').close();
            break;
        case 'ron': case 'pass': respond(g,b.id==='ron'); break;
        case 'tsumo':
            if (!mine()||!selfWin(g).points) return;
            settle(g,[selfWin(g)],true); break;
        case 'next':
            if (g.phase==='final') return results();
            if (g.phase!=='end') return;
            g.round++; begin(g); break;
        default: return;
    }
    update();
});
update();
if ('serviceWorker' in navigator && location.protocol!=='file:')
    navigator.serviceWorker.register('./sw.js').catch(console.warn);
