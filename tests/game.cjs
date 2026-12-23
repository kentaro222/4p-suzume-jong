// Run from repository root with node tests/game.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = name => fs.readFileSync(name+'.js','utf8');
const core = ['rules','cpu','game'].map(script).join('\n');
let seed=331;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const math=Object.create(Math,{random:{value:random}});
vm.runInNewContext(core+`
const t=(val,red=false)=>({type:'souzu',val,red});
const hand=(...vals)=>vals.map(x=>t(x));
// A double-safe 3 now attracts both players. Breaking the middle 4
// costs more flexibility, so only the defensive profile chooses it.
const choice=(name,safe)=>chooseDiscard({seat:names.indexOf(name),hand:hand(2,3,4,5,6,9),
    rivers:[hand(safe),[],hand(safe),[]],scores:[40,40,40,40],
    dealer:0,dora:t(8),remaining:10,round:4,level:2});
assert.equal(names[0],"悟空");
assert.equal(choice("三蔵",3),1);
assert.equal(choice("悟浄",3),1);
assert.equal(choice("三蔵",4),2);
assert.equal(choice("悟浄",4),5);
assert.equal(checkWin(hand(2,3,4,5,6,7),true,t(1)).points,0);
assert.equal(checkWin(hand(2,3,4,6,6,6),true,t(6)).points,15);
assert.equal(checkWin(hand(1,1,1,9,9,9),false,t(1)).points,19);
assert.equal(checkWin(hand(1,2,3,4,5,6).map(x=>t(x.val,true)),false,t(1)).points,22);
const g=newMatch();
g.currentDealer=3;
g.currentTurn=3;
g.doraTile=t(3);
g.players[0].hand=hand(1,2,7,8,9);
g.players[1].hand=hand(1,2,7,8,9);
g.players[2].hand=hand(1,1,4,5,8);
g.players[3].hand=hand(3,4,4,5,5,6);
g.players[3].score=7;
discard(g,0);
assert.equal(g.phase,'ron');
const pass=JSON.parse(JSON.stringify(g));
respond(pass,false);
assert.equal(pass.result.wins[0].i,1);
const furiten=JSON.parse(JSON.stringify(g));
furiten.players[0].discards.push(t(3,true));
assert.equal(candidates(furiten).length,1);
respond(g,true);
assert.equal(g.result.wins.length,2);
assert.equal(g.result.wins[0].paid,5);
assert.equal(g.result.wins[1].paid,2);
assert.equal(g.players[3].score,0);
assert.equal(g.stats.best.points,5);
assert.equal(migrate({...g,gameOver:true,roundNum:5,currentDealer:0,startingDealer:0}).round,15);
const total=emptyStats();
for (let i=0;i<30;i++) {
    const m=newMatch(i%3);
    let steps=0;
    while (m.phase!=='final') {
        assert(++steps<1000);
        assert.equal(m.deck.length+m.players.reduce((n,p)=>n+p.hand.length+p.discards.length,0)+1,44);
        if (m.phase==='end') { m.round++; begin(m); }
        else if (m.phase==='ron') respond(m,true);
        else if (m.currentTurn) cpuTurn(m);
        else if (selfWin(m).points) settle(m,[selfWin(m)],true);
        else discard(m,5);
        assert.equal(scoresOf(m).reduce((a,b)=>a+b),160);
        assert(scoresOf(m).every(n=>n>=0));
    }
    assert.equal(m.stats.hands,16);
    assert.equal(m.history.length,16);
    accumulate(total,m.stats);
}
assert.equal(total.games,30);
assert.equal(total.hands,480);
`,{assert,Math:math});

// Smoke-test scripts in browser load order, using in-memory storage and minimal DOM stubs.
const storage=new Map(), elements={}, listeners={};
const context={
    Math:math, navigator:{},clearTimeout(){},setTimeout(fn){context.tick=fn},
    document:{
        getElementById(id){return elements[id]??={showModal(){this.open=true},close(){this.open=false}}},
        addEventListener(event,fn){listeners[event]=fn}
    },
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}
};
function load(){
    vm.runInNewContext(core+'\n'+script('ui'),{...context});
}
// Simulate prepending records while reading an older entry.
const entries=context.document.getElementById('entries');
Object.defineProperty(entries,'scrollHeight',{get(){
    return (this.innerHTML.match(/<div>/g)||[]).length*50+40;
}});
const ui=vm.createContext({...context});
vm.runInContext(core+'\n'+script('ui'),ui);
const appendLog="g.log.unshift({from:1,tile:g.doraTile}); renderLog()";
vm.runInContext(appendLog,ui);
assert.equal(entries.scrollTop,0);
entries.scrollTop=20;
vm.runInContext(appendLog,ui);
assert.equal(entries.scrollTop,70);
vm.runInContext('g.log=[];renderLog()',ui);
assert.equal(entries.scrollTop,0);
load();
const data=()=>JSON.parse(storage.get('suzume.v8'));
function click(id,drop) {
    listeners.click({target:{closest:()=>({id,hasAttribute:()=>drop!==undefined,dataset:{drop}})}});
}
for(let n=0;n<1000;n++){
    const m=data().game;
    if(m.phase==='final')break;
    if(m.phase==='end')click('next');
    else if(m.phase==='ron')click('ron');
    else if(m.currentTurn)context.tick();
    else click('',5);
}
assert.equal(data().total.games,1);
load();
assert.equal(data().total.games,1);
assert.match(elements.content.innerHTML,/最終結果/);
click('again');
assert.equal(data().game.round,0);
assert.equal(data().total.games,1);
console.log('Passed: scoring, multi-ron, migration, 480 hands, UI lifecycle and reload');
