const { Tracker } = require('./parser');
const cards = { base: id => ({ id, name: id, tier: 2, races: ['BEAST'], atk: 1, health: 1, text: '' }) };
const t = new Tracker(cards);
const L = s => 'D 10:00:00.0000000 GameState.DebugPrintPower() - ' + s;
const G = s => 'D 10:00:00.0000000 GameState.DebugPrintGame() - ' + s;
[G('BuildNumber=1'), G('GameType=GT_BATTLEGROUNDS'), G('PlayerID=1, PlayerName=Me#1234'), G('PlayerID=2, PlayerName=The Innkeeper'),
 L('    CREATE_GAME'), L('    GameEntity EntityID=1'), L('        tag=STEP value=BEGIN_MULLIGAN'),
 L('    Player EntityID=2 PlayerID=1 GameAccountId=[hi=1 lo=2]'), L('    Player EntityID=3 PlayerID=2 GameAccountId=[hi=1 lo=3]'),
 L('    FULL_ENTITY - Creating ID=10 CardID=HERO_ME'), ...Object.entries({ CARDTYPE: 'HERO', CONTROLLER: 1, PLAYER_ID: 1, PLAYER_LEADERBOARD_PLACE: 1, HEALTH: 40, PLAYER_TECH_LEVEL: 2 }).map(([k, v]) => L(`        tag=${k} value=${v}`)),
 L('    FULL_ENTITY - Creating ID=11 CardID=HERO_OPP'), ...Object.entries({ CARDTYPE: 'HERO', CONTROLLER: 9, PLAYER_ID: 5, PLAYER_LEADERBOARD_PLACE: 2, HEALTH: 40, DAMAGE: 6, ARMOR: 5, PLAYER_TECH_LEVEL: 3 }).map(([k, v]) => L(`        tag=${k} value=${v}`)),
 L('    TAG_CHANGE Entity=Me#1234 tag=NEXT_OPPONENT_PLAYER_ID value=5'), L('    TAG_CHANGE Entity=Me#1234 tag=BACON_BLOODGEMBUFFATKVALUE value=2'),
 L('    TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_ACTION'),
 L('    FULL_ENTITY - Creating ID=20 CardID=BG_X'), ...['ZONE=PLAY', 'CARDTYPE=MINION', 'CONTROLLER=3'].map(s => L('        tag=' + s.replace('=', ' value='))),
 L('    TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_COMBAT'),
 L('    FULL_ENTITY - Creating ID=30 CardID=BG_Y'), ...['ZONE=PLAY', 'CARDTYPE=MINION', 'CONTROLLER=3', 'ATK=3', 'HEALTH=4', 'TAUNT=1', 'ZONE_POSITION=1'].map(s => L('        tag=' + s.replace('=', ' value='))),
 L('    TAG_CHANGE Entity=GameEntity tag=PROPOSED_ATTACKER value=30'),
 L('    TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_ACTION')].forEach(l => t.feed(l));
const s = t.snapshot();
console.log(JSON.stringify({ phase: s.phase, tribes: s.tribes, boosts: s.boosts, opp: s.heroes.map(h => ({ n: h.name, hp: h.hp, board: h.board && h.board.minions.map(m => m.id + ' ' + m.atk + '/' + m.health) })) }, null, 1));
