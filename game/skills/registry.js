const SKILL = {
  todo: { q: todoQ, e: todoE, f: todoF, r: todoR, atk: todoJ, blink: todoBlink },
  miwa: { q: miwaQ, e: miwaE, f: miwaF, r: miwaR, atk: miwaJ, blink: miwaBlink },
  naoya: { q: naoyaQ, e: naoyaE, f: naoyaF, r: naoyaR, atk: naoyaJ, blink: naoyaBlink },
  gojo: { q: gojoQ, e: gojoE, f: gojoF, r: gojoR, atk: gojoJ, blink: gojoBlink },
  yuji: { q: yujiQ, e: yujiE, f: yujiF, r: yujiR, atk: yujiJ, blink: yujiBlink },
  higuruma: { q: higuQ, e: higuE, f: higuF, r: higuR, atk: higuJ, blink: higuBlink },
  kashimo: { q: kashiQ, e: kashiE, f: kashiF, r: kashiR, atk: kashiJ, blink: kashiBlink },
  toji: { q: tojiQ, e: tojiE, f: tojiF, r: tojiR, atk: tojiJ, blink: tojiBlink },
  hakari: { q: hakariQ, e: hakariE, f: hakariF, r: hakariR, atk: hakariJ, blink: hakariBlink },
  yuta: { q: yutaQ, e: yutaE, f: yutaF, r: yutaR, atk: yutaJ, blink: yutaBlink },
  jogo: { q: jogoQ, e: jogoE, f: jogoF, r: jogoR, atk: jogoJ, blink: jogoBlink },
  ryomen: { q: ryoQ, e: ryoE, f: ryoF, r: ryoR, atk: ryoJ, blink: ryoBlink },
  mahito: { q: mahitoQ, e: mahitoE, f: mahitoF, r: mahitoR, atk: mahitoJ, blink: mahitoBlink },
  megumi: { q: megumiQ, e: megumiE, f: megumiF, r: megumiR, atk: megumiJ, blink: megumiBlink },
  mahoraga: { q: mahoragaQ, e: mahoragaE, f: mahoragaF, r: mahoragaR, atk: mahoragaJ, blink: mahoragaBlink },
  geto: { q: getoQ, e: getoE, f: getoF, r: getoR, atk: getoJ, blink: getoBlink },
  // 里梅：技能未设计，占位空操作。角色本身被锁、玩家选不到，这里只为兜住隐藏调用路径。
  choso:{atk:chosoJ,q:chosoQ,e:chosoE,f:chosoF,r:chosoR,blink:chosoBlink},
  yuki:{atk:yukiJ,q:yukiQ,e:yukiE,f:yukiF,r:yukiR,blink:yukiBlink},
  uraume: { q: uraumeQ, e: uraumeE, f: uraumeF, r: uraumeR, atk: uraumeJ, blink: uraumeBlink },
};

const FIRE_F = {
  choso: chosoFireF,
  naoya: naoyaFireF,
  gojo: gojoFireF,
  yuji: yujiFireF,
  higuruma: higuFireF,
  kashimo: kashiFireF,
  toji: tojiFireF,
  hakari: hakariFireF,
  yuta: yutaFireF,
  jogo: jogoFireF,
  ryomen: ryoFireF,
};

const FIRE_R = {
  kashimo: kashiFireR,
  yuta: yutaFireR,
  geto: getoRFire,
};

const J_DMG = { yuki: 20, naoya: 22, gojo: 24, yuji: 18, higuruma: 22, kashimo: 28, toji: 35, hakari: 28, yuta: 26, jogo: 24, ryomen: 28, mahito: 35, megumi: 24, mahoraga: 40, geto: 28, uraume: 18 };
