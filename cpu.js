// The CPU receives its own hand and public information only.
function chooseDiscard({hand, rivers, scores, seat, dealer, dora, remaining, round, level}) {
    const pool = makeDeck();
    for (const t of [dora,...hand,...rivers.flat()]) {
        const n = pool.findIndex(x=>same(x,t) && x.red===t.red);
        if (n>=0) pool.splice(n,1);
    }
    const unseen = pool.filter((t,i)=>pool.findIndex(x=>same(x,t)&&x.red===t.red)===i);
    const late = round>=12;
    const lead = scores[seat]-Math.max(...scores.filter((_,i)=>i!==seat));
    const speed = seat===1 ? 1.4 : 1;
    const value = seat===2 ? 1.65 : 1;
    const defense = seat===3 ? 1.65 : seat===1 ? .7 : 1;
    const urgency = late && lead<0 ? (round===15 ? 2 : 1.3) : 1;
    const protect = late && lead>0 ? (round===15 ? 3 : 1.6) : 1;
    const bonus = t => Number(t.red || t.type==='chun')+Number(same(t,dora));
    function danger(t) {
        // A matching discard rules out ron for that opponent, including red variants.
        return rivers.reduce((risk,r,i)=>{
            if (i===seat || r.some(x=>same(x,t))) return risk;
            const threat = (i===dealer ? 1.35 : 1)*(1+r.length*.18);
            const rival = late && Math.abs(scores[i]-scores[seat])<=10 ? 1.4 : 1;
            return risk + threat*rival*(1+bonus(t)*.55);
        },0);
    }
    // Evaluate actual payments and rank changes for each possible source.
    function payoff(points,from) {
        const after=[...scores];
        const tsumo=from===seat;
        for (let i=0;i<4;i++) {
            if (i===seat || (!tsumo && i!==from)) continue;
            const paid=Math.min(after[i],tsumo ? Math.ceil(points/3) : points);
            after[i]-=paid;
            after[seat]+=paid;
        }
        const gain=after[seat]-scores[seat];
        const places=rank(scores,seat)-rank(after,seat);
        const weight=level===2 ? (round===15 ? 10 : late ? 2 : 0) : 0;
        return speed*2 + (gain-4)*value*urgency*.42 + places*weight;
    }
    function evaluate(drop,k) {
        const keep = hand.filter((_,i)=>i!==k);
        let shape = 0;
        for (const t of keep) {
            shape += bonus(t)*value*urgency;
            for (const x of keep) {
                if (x===t) continue;
                if (same(x,t)) shape+=1;
                else if (x.type==='souzu' && t.type==='souzu')
                    shape += [0,.7,.35][Math.abs(x.val-t.val)] || 0;
            }
        }
        if (!level) return shape;
        let attack = 0;
        for (const x of unseen) {
            const {points} = checkWin([...keep,x],seat===dealer,dora);
            if (!points) continue;
            const copies = pool.filter(t=>same(t,x)&&x.red===t.red).length;
            const furiten = same(x,drop)||rivers[seat].some(t=>same(t,x));
            let reward=remaining>=4 ? payoff(points,seat) : 0;
            if (!furiten) {
                for (let offset=1;offset<=Math.min(3,remaining);offset++)
                    reward+=.55*payoff(points,(seat+offset)%4);
            }
            attack+=copies*reward;
        }
        const risk = danger(drop)*defense*protect/urgency*(level===2 ? .85 : .32);
        return shape*.55 + attack - risk;
    }
    const options = hand.map(evaluate);
    return options.indexOf(Math.max(...options));
}
