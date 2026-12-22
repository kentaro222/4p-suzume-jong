const emptyStats = () => ({games:0,first:0,ranks:0,hands:0,wins:0,tsumo:0,losses:0,points:0,best:null});
const scoresOf = g => g.players.map(p=>p.score);
const roundName = n => '第'+(1+Math.floor(n/4))+'周 '+(1+n%4)+'局';

function newMatch(level=1) {
    const g = {level, round:0, startingDealer:Math.floor(Math.random()*4),
        players:names.map(()=>({score:40})), history:[], stats:emptyStats()};
    begin(g);
    return g;
}

function begin(g) {
    g.deck = makeDeck();
    for (let i=g.deck.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [g.deck[i],g.deck[j]]=[g.deck[j],g.deck[i]];
    }
    g.currentDealer=(g.startingDealer+g.round)%4;
    g.currentTurn=g.currentDealer;
    for (const p of g.players) {
        p.discards=[];
        p.hand=g.deck.splice(-5);
        sortHand(p.hand);
    }
    g.doraTile=g.deck.pop();
    g.lastDiscard=null;
    g.log=[];
    g.result=null;
    draw(g);
}

function draw(g) {
    if (!g.deck.length) return settle(g,[]);
    g.players[g.currentTurn].hand.push(g.deck.pop());
    g.phase='play';
}

function selfWin(g) {
    const i=g.currentTurn, hand=g.players[i].hand;
    return {i, hand:[...hand], ...checkWin(hand,i===g.currentDealer,g.doraTile)};
}

function discard(g,k) {
    const from=g.currentTurn, p=g.players[from];
    if (g.phase!=='play'||!p.hand[k]) return;
    const [tile]=p.hand.splice(k,1);
    sortHand(p.hand);
    p.discards.push(tile);
    g.lastDiscard={from,tile};
    g.log.unshift(g.lastDiscard);
    g.phase='ron';
    if (!candidates(g).some(w=>w.i===0)) respond(g,false);
}

function respond(g,accept) {
    if (g.phase!=='ron') return;
    const wins=candidates(g).filter(w=>w.i!==0||accept);
    if (wins.length) return settle(g,wins);
    g.currentTurn=(g.currentTurn+1)%4;
    draw(g);
}

function cpuTurn(g) {
    const seat=g.currentTurn;
    if (!seat || g.phase!=='play') return;
    const win=selfWin(g);
    if (win.points) return settle(g,[win],true);
    discard(g,chooseDiscard({
        hand:g.players[seat].hand, rivers:g.players.map(p=>p.discards),
        scores:scoresOf(g), seat, dealer:g.currentDealer, dora:g.doraTile,
        remaining:g.deck.length, round:g.round, level:g.level
    }));
}

// Keep the discarded tile in the river. Each winning hand has its own display copy.
function settle(g,wins,tsumo=false) {
    if (!['play','ron'].includes(g.phase)) return;
    const before=scoresOf(g);
    const from=wins.length&&!tsumo ? g.lastDiscard.from : null;
    for (const w of wins) {
        w.paid=0;
        g.players.forEach((p,i)=>{
            if (i===w.i || (!tsumo && i!==from)) return;
            const amount=Math.min(p.score,tsumo ? Math.ceil(w.points/3) : w.points);
            p.score-=amount;
            g.players[w.i].score+=amount;
            w.paid+=amount;
        });
    }
    const delta=scoresOf(g).map((s,i)=>s-before[i]);
    const kind=tsumo?'ツモ':wins.length?'ロン':'流局';
    g.result={kind,wins,delta,from};
    const mine=wins.find(w=>w.i===0);
    const s=g.stats;
    s.hands++;
    if (mine) {
        s.wins++;
        s.tsumo+=Number(tsumo);
        s.points+=mine.points;
        if (!s.best || mine.points>s.best.points)
            s.best={...mine,round:g.round,kind,dora:g.doraTile};
    }
    if (from===0) s.losses++;
    g.history.unshift({round:g.round,kind,who:wins.map(w=>w.i),from,delta:delta[0],score:g.players[0].score});
    g.phase=g.round===15?'final':'end';
    if (g.phase==='final') {
        s.games=1;
        s.ranks=rank(scoresOf(g),0);
        s.first=Number(s.ranks===1);
    }
}

function accumulate(total,s) {
    for (const key of Object.keys(emptyStats())) {
        if (key!=='best') total[key]+=s[key];
        else if (s.best && (!total.best||total.best.points<s.best.points)) total.best=s.best;
    }
}

// v7 stored the NEXT dealer and lap at the end of a hand.
function migrate(old) {
    const g={...old,level:1,log:[],history:[],stats:emptyStats(),partial:true};
    const n=(old.roundNum-1)*4+(old.currentDealer-old.startingDealer+4)%4;
    g.round=n-Number(old.gameOver);
    if (old.gameOver) {
        g.currentDealer=(old.currentDealer+3)%4;
        g.phase=n===16?'final':'end';
    } else if (g.players[g.currentTurn].hand.length===6) g.phase='play';
    else {
        g.phase='ron';
        if (!candidates(g).some(w=>w.i===0)) respond(g,false);
    }
    return g;
}
