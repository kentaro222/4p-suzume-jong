const TILE_TYPES = { SOUZU: 'souzu', HATSU: 'hatsu', CHUN: 'chun' };
function sortHand(hand) {
    const typeOrder = { 'souzu': 1, 'hatsu': 2, 'chun': 3 };
    hand.sort((a, b) => {
        if(a.type !== b.type) return typeOrder[a.type] - typeOrder[b.type];
        if(a.val !== b.val) return a.val - b.val;
        return (a.red === b.red) ? 0 : (a.red ? -1 : 1);
    });
}

function checkWin(tiles6, isDealer, doraTileObj) {
    const splits = [
        [[0,1,2], [3,4,5]], [[0,1,3], [2,4,5]], [[0,1,4], [2,3,5]], [[0,1,5], [2,3,4]],
        [[0,2,3], [1,4,5]], [[0,2,4], [1,3,5]], [[0,2,5], [1,3,4]],
        [[0,3,4], [1,2,5]], [[0,3,5], [1,2,4]], [[0,4,5], [1,2,3]]
    ];

    let bestResult = { points: 0, yaku: [] };
    let isComplete = false;
    let validSplits = [];
    
    for (let split of splits) {
        let g1 = [tiles6[split[0][0]], tiles6[split[0][1]], tiles6[split[0][2]]];
        let g2 = [tiles6[split[1][0]], tiles6[split[1][1]], tiles6[split[1][2]]];
        let p1 = evaluateMeld(g1);
        let p2 = evaluateMeld(g2);
        if (p1 > 0 && p2 > 0) {
            isComplete = true;
            validSplits.push({g1, g2, p1, p2});
        }
    }

    if (!isComplete) return bestResult;

    let isAllGreen = tiles6.every(t => !t.red && t.type !== TILE_TYPES.CHUN && 
                     (t.type === TILE_TYPES.HATSU || (t.type === TILE_TYPES.SOUZU && [2,3,4,6,8].includes(t.val))));
    let isChinyao = tiles6.every(t => t.type === TILE_TYPES.HATSU || t.type === TILE_TYPES.CHUN || 
                    (t.type === TILE_TYPES.SOUZU && [1,9].includes(t.val)));
    let isSuperRed = tiles6.every(t => t.red || t.type === TILE_TYPES.CHUN);

    // 特殊役は赤牌・ドラ・タンヤオ・チャンタとは複合しないが、
    // 完成形を構成する順子(1点)・刻子(2点)の基本点とは合算する。
    // 複数の分け方が成立する場合は、基本点が最も高い分け方を採用する。
    const bestMeldPoints = Math.max(...validSplits.map(vs => vs.p1 + vs.p2));

    if (isSuperRed) {
        let pts = 20 + bestMeldPoints;
        let yaku = [`基本点(${bestMeldPoints})`, "スーパーレッド(20)"];
        if (isDealer) { pts += 2; yaku.push("親ボーナス(2)"); }
        return { points: pts, yaku: yaku };
    }
    if (isChinyao) {
        let pts = 15 + bestMeldPoints;
        let yaku = [`基本点(${bestMeldPoints})`, "チンヤオ(15)"];
        if (isDealer) { pts += 2; yaku.push("親ボーナス(2)"); }
        return { points: pts, yaku: yaku };
    }
    if (isAllGreen) {
        let pts = 10 + bestMeldPoints;
        let yaku = [`基本点(${bestMeldPoints})`, "オールグリーン(10)"];
        if (isDealer) { pts += 2; yaku.push("親ボーナス(2)"); }
        return { points: pts, yaku: yaku };
    }

    for (let vs of validSplits) {
        let basePoints = 0; // 基本点（5点の条件に使う点数）
        let yakuList = [];

        basePoints += vs.p1 + vs.p2;
        yakuList.push(`基本点(${vs.p1 + vs.p2})`);

        let redCount = tiles6.filter(t => t.red || t.type === TILE_TYPES.CHUN).length;
        if (redCount > 0) {
            basePoints += redCount;
            yakuList.push(`赤牌x${redCount}`);
        }

        if (doraTileObj) {
            let doraCount = tiles6.filter(t => t.type === doraTileObj.type && t.val === doraTileObj.val).length;
            if (doraCount > 0) {
                basePoints += doraCount;
                yakuList.push(`ドラx${doraCount}`);
            }
        }

        let hasYaochu = tiles6.some(t => t.type === TILE_TYPES.HATSU || t.type === TILE_TYPES.CHUN || (t.type === TILE_TYPES.SOUZU && [1,9].includes(t.val)));
        if (!hasYaochu) {
            basePoints += 1;
            yakuList.push("タンヤオ(1)");
        }

        let hasYaochuG1 = vs.g1.some(t => t.type === TILE_TYPES.HATSU || t.type === TILE_TYPES.CHUN || (t.type === TILE_TYPES.SOUZU && [1,9].includes(t.val)));
        let hasYaochuG2 = vs.g2.some(t => t.type === TILE_TYPES.HATSU || t.type === TILE_TYPES.CHUN || (t.type === TILE_TYPES.SOUZU && [1,9].includes(t.val)));
        if (hasYaochuG1 && hasYaochuG2) {
            basePoints += 2;
            yakuList.push("チャンタ(2)");
        }

        // 基本点だけで5点以上あるか判定する
        if (basePoints >= 5) {
            let finalPoints = basePoints;
            
            // 5点条件を満たしている場合のみ、親ボーナスを加算
            if (isDealer) {
                finalPoints += 2;
                yakuList.push("親ボーナス(2)");
            }

            if (finalPoints > bestResult.points) {
                bestResult = { points: finalPoints, yaku: yakuList };
            }
        }
    }

    return bestResult; // 5点未満の場合は初期値の {points: 0, yaku: []} が返る
}

function evaluateMeld(g) {
    if (g[0].type === g[1].type && g[1].type === g[2].type && g[0].val === g[1].val && g[1].val === g[2].val) return 2;
    if (g[0].type === TILE_TYPES.SOUZU && g[1].type === TILE_TYPES.SOUZU && g[2].type === TILE_TYPES.SOUZU) {
        let vals = g.map(t => t.val).sort((a,b)=>a-b);
        if (vals[0] + 1 === vals[1] && vals[1] + 1 === vals[2]) return 1;
    }
    return 0;
}

function makeDeck() {
    const tiles = [];
    for (let i = 0; i < 4; i++) {
        for (let val = 1; val <= 9; val++)
            tiles.push({ type: 'souzu', val, red: i === 0 });
        for (const type of ['hatsu', 'chun']) tiles.push({ type, val: 0, red: false });
    }
    return tiles;
}

const same = (a,b) => a.type === b.type && a.val === b.val;
const blocked = (p,t) => p.discards.some(d => same(d,t));
const rank = (scores,i) => 1 + scores.filter(s => s > scores[i]).length;
const names = ['悟空','三蔵','八戒','悟浄'];
const profiles = [
    {label:'', speed:1, value:1, defense:1},
    {label:'守備', speed:1, value:1, defense:1.30},
    {label:'高打点', speed:1, value:1.65, defense:1},
    {label:'速攻', speed:1.4, value:1, defense:0.90}
];
const styles = profiles.map(p=>p.label);
const levels = ['初級','中級','上級'];

function candidates(g) {
    const {from,tile} = g.lastDiscard;
    const wins = [];
    for (let offset=1; offset<=3; offset++) {
        const i = (from+offset)%4;
        if (blocked(g.players[i],tile)) continue;
        const hand = [...g.players[i].hand,tile];
        const result = checkWin(hand,i===g.currentDealer,g.doraTile);
        if (result.points) wins.push({i,hand,...result});
    }
    return wins;
}
