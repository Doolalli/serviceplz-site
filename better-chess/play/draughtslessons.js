// Draughts lessons. A step has words and a position. `go` is a line of moves: with `you` the player finds their own side's moves,
// without it the line is shown. `also` lists other good answers, `any` accepts every legal move, `drill` is played out against
// the computer. test.js checks every line and every answer. Positions list White's squares, then Black's; K marks a king.
const DRAUGHTS_LESSONS = [
  { id: 'rules', name: 'The rules', about: 'Moving, jumping and making a king', steps: [
    { say: 'Draughts is played on the same board as chess, but only on the brown squares, numbered 1 to 32. Each side has 12 men. Black always goes first.', pos: 'B:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,11,12' },
    { say: 'Men move one square forward, always diagonally. You are White here. Move any man.', pos: 'W:W22,26,31:B2,7', you: 'w', any: true, yes: 'That is all there is to a normal move. Men never go backwards.' },
    { say: 'To take a man, jump over it and land on the empty square behind. Take the black man.', pos: 'W:W22,31:B18,2', you: 'w', go: '22x15', yes: 'The man you jump comes off the board.' },
    { say: 'If you can jump, you must. White would love to move a different man here, but has to take. Most of the clever play in draughts comes from this one rule.', pos: 'W:W22,31:B18,2', go: '22x15' },
    { say: 'If the man you moved can jump again, it has to keep going in the same turn. Take two.', pos: 'W:W29:B25,18,1', you: 'w', go: '29x22x15', yes: 'Two men in one turn.' },
    { say: 'When there is more than one jump, you choose which. You do not have to pick the biggest, but look for it. Find the jump that takes two.', pos: 'W:W23:B18,19,11', you: 'w', go: '23x16x7', yes: 'The other jump took only one, so always look at every jump before you choose.', no: 'That jump takes only one. Look the other way.' },
    { say: 'Get a man to the far side and it becomes a king. Do it now.', pos: 'W:W6,30:B12,21', you: 'w', any: true, only: 6, yes: 'It is crowned. Your turn ends there, even if the new king could jump something.', no: 'Move the man that is one step from the far side.' },
    { say: 'Kings move and jump backwards as well as forwards, still one square at a time. Take both men.', pos: 'W:WK14:B18,27', you: 'w', go: '14x23x32', yes: 'A king can turn corners in the middle of a jump too.' },
    { say: 'You win by taking everything, or by leaving your opponent with no move at all. Black has one man left and it is stuck behind yours on 32. Move the other man.', pos: 'W:W23,32:B28', you: 'w', any: true, only: 23, yes: 'Black cannot move, so you win.', no: 'Leave 32 where it is. It is holding Black\'s man still.' }
  ] },
  { id: 'centre', name: 'Own the middle', about: 'Where your men do the most work', steps: [
    { say: 'The four squares in the middle matter most: 14, 15, 18 and 19. A man there can go two ways and helps the men on both sides of it.', pos: 'B:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,11,12', marks: [14, 15, 18, 19] },
    { say: 'A man on the edge has only one way forward. It feels safe there because it cannot be jumped, but it does half the work. Beginners drift to the sides, and that is where they start to lose.', pos: 'W:W21,20,18:B2,3', marks: [21, 20] },
    { say: 'Black has opened with 11 to 15, the most popular first move of all, straight into the middle. Answer it with a move that fights for the middle too.', pos: 'W:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,12,15', you: 'w', go: '23-19', also: ['22-18', '23-18', '24-19'], yes: 'Good. You are claiming a share of the middle straight away.', no: 'You can play that, but it heads away from the middle. Look for a move to 18 or 19.' },
    { say: 'Two habits for the first ten moves. Move men towards the middle, not along the edges. And bring up new men behind them, instead of running one man on its own.', pos: 'B:W18,19,22,23,26,27,30,32,21,28:B14,15,10,11,6,7,1,3,5,12', marks: [18, 19, 22, 23, 26, 27] }
  ] },
  { id: 'back', name: 'Guard your back row', about: 'Two men can keep kings out', steps: [
    { say: 'A king is worth much more than a man, so make your opponent work for one. You do not need the whole back row. Two men do most of the job: for White they are 30 and 32. For Black they are 1 and 3.', pos: 'W:W30,32:B1,3', marks: [30, 32, 1, 3] },
    { say: 'Watch Black try to get through on one side. The man on 30 takes it.', pos: 'B:W30,32,21:B22,5', go: '22-26 30x23' },
    { say: 'Now the other side. The man on 32 takes it.', pos: 'B:W30,32,21:B24,5', go: '24-27 32x23' },
    { say: 'You need a move here. Bring out a man without breaking the guard on 30 and 32.', pos: 'W:W29,30,31,32:B5,6,7,8', you: 'w', go: '31-27', also: ['29-25', '31-26'], yes: 'Right. 29 and 31 are the ones to use. Keep 30 and 32 at home as long as you can.', no: 'That man is one of the two guards. Use 29 or 31 instead.' },
    { say: 'Do not leave all four men at home for the whole game. They would be missing from the fight, and your opponent would have more men in the middle than you.', pos: 'W:W30,32,22,23,18:B1,3,10,11,15', marks: [30, 32] }
  ] },
  { id: 'together', name: 'Move as a team', about: 'Never leave a gap behind a man', steps: [
    { say: 'A man can only be jumped if the square behind it is empty. Here Black\'s man on 15 is about to jump the one on 18 and land on 22.', pos: 'W:W18,26,31:B11,15,3', marks: [18, 22] },
    { say: 'It is your move. Save the man on 18.', pos: 'W:W18,26,31:B11,15,3', you: 'w', go: '26-22', also: ['18-14'], yes: 'Good. Filling the square behind makes a man safe, and so does stepping out of the way.', no: 'Black still jumps the man on 18. Fill the square behind it, or move it out of danger.' },
    { say: 'Pairs and triangles of men are hard to attack, because each one fills the gap behind another. Single men with space all round them are targets.', pos: 'W:W18,22,23,26,27:B9,12,3', marks: [18, 22, 23] },
    { say: 'Before every move, ask two questions. What can they jump after this? And if they jump, what can I jump back?', pos: 'W:W18,22,23,26,27:B9,12,3' }
  ] },
  { id: 'shot', name: 'Give one, take two', about: 'The shot that wins most games', steps: [
    { say: 'Because jumping is compulsory, you can force your opponent to move exactly where you want. Offer one man, and collect two. Watch.', pos: 'W:W23,27,32:B7,14,16', go: '23-19 16x23 27x18x9' },
    { say: 'Now you do it. Offer the right man, then take your two.', pos: 'W:W23,27,32:B7,14,16', you: 'w', go: '23-19 16x23 27x18x9', yes: 'Black had no choice, and you came out a man ahead.', no: 'That gives Black a free hand. Which man could you offer so that Black\'s jump lands next to 27?' },
    { say: 'What to look for: two enemy men with an empty square behind each. Then find a man you can give away that pulls a piece onto the square that joins them up.', pos: 'W:W23,27,32:B7,14,16', marks: [9, 18] },
    { say: 'Here is one from the other side of the board. You are Black. Give one man and take two.', pos: 'B:W13,14,16,18,30:B1,3,4,5,8', you: 'b', go: '8-11 16x7 3x10x17', yes: 'The man on 3 was waiting to jump twice. Back row men are often the ones that finish a shot.', no: 'Look at your man on 3. Which gift would let it jump twice?' },
    { say: 'Look out for the same thing coming at you. Whenever your opponent gives you a man for nothing, stop and ask what happens after you take it. You may have a different jump that is safer.', pos: 'W:W23,27,32:B7,14,16' }
  ] },
  { id: 'swap', name: 'Swapping men', about: 'When a fair trade helps you', steps: [
    { say: 'A swap is one man each. It looks even, but it is not neutral. If you are ahead, swaps help you: three against two is a bigger lead than eleven against ten.', pos: 'W:W16,18,21,28:B5,7,10' },
    { say: 'You are ahead here, four men to three. Force a swap.', pos: 'W:W16,18,21,28:B5,7,10', you: 'w', go: '18-14 10x17 21x14', yes: 'Three against two now, and your man on 14 is well on its way.', no: 'You can play that, but there is a swap that makes your lead count for more.' },
    { say: 'Again, you are four against three. Offer the swap that leaves Black stretched.', pos: 'W:W17,21,26,28:B8,10,20', you: 'w', go: '17-14 10x17 21x14', yes: 'Another pair gone, and your man on 14 has a clear run.', no: 'That does not swap anything. Offer a man that you can take back for.' },
    { say: 'If you are behind, do the opposite. Avoid swaps, keep men on the board, and look for a shot. You can also swap to break up an attack or to clear a man that is holding you up.', pos: 'B:W17,21,26,28:B8,10,20' }
  ] },
  { id: 'corners', name: 'Corners and traps', about: 'Squares that help and squares that hurt', steps: [
    { say: 'The two corners are not alike. Squares 28 and 32 are a double corner: a king can step back and forth there for ever. Squares 1 and 5 are the other one.', pos: 'W:WK32:BK1', marks: [28, 32, 1, 5] },
    { say: 'Squares 4 and 29 are single corners. There is only one way in or out, so a king there can be shut in.', pos: 'W:WK29:BK4', marks: [4, 29] },
    { say: 'A black man on 28 has only one square to go to: 32. While White keeps a man on 32, it is stuck. White plays on with everything else. The same trap catches a white man on 5, when Black keeps a man on 1.', pos: 'W:W23,32,30:B28,3,10', marks: [28, 32] },
    { say: 'So do not rush a man down the side into that hole, unless you are sure the guard has to leave. And if your opponent does it, keep the guard at home.', pos: 'W:W23,32,30:B28,3,10' }
  ] },
  { id: 'kings', name: 'Using a king', about: 'Attack from behind', steps: [
    { say: 'The first king often decides the game. Men can only jump forwards, so a king that gets behind them can attack without being taken.', pos: 'W:WK2:B9,10', marks: [2] },
    { say: 'Attack both men at once. Black can only save one.', pos: 'W:WK2:B9,10', you: 'w', go: '2-6 9-14 6x15', yes: 'That is a fork. Black moved one, so you took the other.', no: 'That only attacks one man. Find the square next to both of them.' },
    { say: 'A king is worth giving up a man for, if it then wins one back. Bring a new king out at once. Left on the back row, it does nothing.', pos: 'W:WK2,22,26:B9,10,21' }
  ] },
  { id: 'move', name: 'Having the move', about: 'The trick strong players count on', steps: [
    { say: 'When two pieces meet head on with one empty square between them, whoever has to move must give way. Strong players call it "having the move" when it will be the other side that gives way.', pos: 'B:W23:B15', marks: [23, 15] },
    { say: 'Here it is Black\'s turn. Both ways forward lose the man.', pos: 'B:W23:B15', go: '15-18 23x14' },
    { say: 'It is your turn. One move leaves Black facing you with nowhere to go. The other lets Black past.', pos: 'W:W27:B15', you: 'w', go: '27-23 15-19 23x16', yes: 'You stopped straight in front of it, and Black had to walk into you.', no: 'Black slips past that. Stop directly in front, with one empty square between you.' },
    { say: 'You can count it in advance. Look at the four files that have a brown square on your own back row. When it is your turn, count every piece on those files, both colours. An odd number means you have the move.', pos: 'W:W27:B15', marks: [29, 30, 31, 32] },
    { say: 'In that last position only the man on 15 stood on one of those files. One is odd, so you had the move. A one for one swap usually changes who has it, which is another reason to choose your swaps carefully.', pos: 'W:W27:B15', marks: [15] }
  ] },
  { id: 'ending', name: 'Two kings against one', about: 'Finish the game off', steps: [
    { say: 'You will get this ending again and again. The lone king runs to a double corner and steps back and forth. Two kings can always force it out. Watch how.', pos: 'W:WK14,K18:BK1', go: '14-9 1-5 18-14 5-1 9-5 1-6 5-1 6-2 14-18 2-7 18-15 7-3 15-11 3-7 11x2' },
    { say: 'The idea: one king takes the corner away, the other waits just outside. Then offer a square that Black has to step onto.', pos: 'W:WK5,K14:BK1', marks: [5, 14] },
    { say: 'Your turn. Win this against the computer. Take your time: you have 40 moves.', pos: 'W:WK14,K18:BK5', you: 'w', drill: true, yes: 'You won it. Get this right and no lone king will ever escape you.' }
  ] },
  { id: 'openings', name: 'Good first moves', about: 'Names worth knowing', steps: [
    { say: 'Black has seven first moves. 11 to 15 is the favourite. It takes the middle and leaves the back row alone. Players call it Old Faithful.', pos: 'START', go: '11-15' },
    { say: '9 to 14 is a sound choice too. It heads for the middle from the other side. If White answers 22 to 18, it is called the Double Corner.', pos: 'START', go: '9-14 22-18' },
    { say: 'The Single Corner is one of the oldest openings there is: 11 to 15, 22 to 18, and then men come off on both sides straight away.', pos: 'START', go: '11-15 22-18 15x22 25x18' },
    { say: '11 to 16 is called the Bristol, and 10 to 15 is the Kelso. The other three are 10 to 14, 12 to 16 and 9 to 13. That last one goes to the edge, which gives White a freer hand in the middle.', pos: 'START', marks: [13, 14, 15, 16] },
    { say: 'As White, answer towards the middle and keep 30 and 32 at home. You already know why. Now go and play a game.', pos: 'W:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,12,15', marks: [18, 19, 30, 32] }
  ] }
];
// Draughts puzzles, found in games the computer played against itself. Each has one winning move at every turn. [id, position, moves]
const DRAUGHTS_PUZZLES = [
  ['j55699', 'B:W9,14,17,28:B5,7,15,20,27', '7-10 14x7 5x14x21'],
  ['q169uf', 'W:W19,20,21,23,26:B4,11,12,14,17', '19-16 12x19 23x16x7'],
  ['b3gfln', 'B:W13,14,16,18,30:B1,3,4,5,8', '8-11 16x7 3x10x17'],
  ['k6gow8', 'B:W15,18,20,23,24:B8,9,11,12,17', '9-14 18x9 11x18x27'],
  ['t4oguf', 'B:W13,15,21,22,23,32:B1,4,6,12', '6-9 13x6 1x10x19x26'],
  ['tf21e7', 'B:W5,6,17,22,26,28:B11,12,13,16,19', '19-24 28x19 16x23x30'],
  ['l2j5p8', 'W:W21,25,27,31,32:B6,10,12,14,15,18,23', '25-22 18x25 27x18x9x2'],
  ['xeo0gj', 'W:W19,21,22,23,25,29:B7,10,12,13,14,20', '22-17 13x22 25x18x9'],
  ['z19zig', 'B:W21,22,23,24,26,27:B12,13,14,15,16,20', '16-19 23x16 12x19x28'],
  ['lr4ags', 'B:W15,18,20,23,24,28:B8,9,11,12,14,21', '9-13 18x9 11x18x27'],
  ['alk1dq', 'W:W13,16,20,22,30,32:B4,6,10,12,14,23,24', '22-18 12x19 18x9x2'],
  ['ekscll', 'B:W14,16,21,22,25,28,32:B1,3,5,6,7,8', '7-11 16x7 3x10x17x26'],
  ['ckjznp', 'W:W13,17,18,19,21,23,32:B6,8,9,10,12,16,28', '17-14 10x17 21x14x5'],
  ['t4ujtj', 'W:W12,13,18,19,23,26,28:B4,6,9,10,11,20,21', '19-15 10x19 23x16x7'],
  ['o4uvms', 'W:W10,18,19,20,23,24,27:B3,8,11,12,13,16,22', '18-15 11x18 20x11x4'],
  ['m1a0hz', 'W:W9,13,19,20,21,23,27,31:B4,7,11,12,14,16', '19-15 11x18 20x11x2'],
  ['bzuw55', 'W:W17,18,19,21,23,27,32:B7,9,10,11,12,16,20', '17-14 10x17 21x14x5'],
  ['hby9pf', 'B:W13,18,19,20,23,24,32:B3,4,6,8,11,12,17', '11-16 20x11 8x15x22'],
  ['6p5abb', 'W:W12,20,21,22,24,25,26:B3,7,9,11,14,15,18', '24-19 15x24 22x15x8'],
  ['4pwr1o', 'B:W16,19,21,22,23,25,29:B3,7,8,10,12,13,14', '14-17 21x14 10x17x26'],
  ['cjxv37', 'B:W14,18,19,20,24,26,29,30:B3,4,5,8,11,12', '11-16 20x11 8x15x22x31'],
  ['spa2ne', 'B:W13,18,19,20,25,30,32:B2,4,7,8,11,12,17', '11-16 20x11 8x15x22x29'],
  ['2rjdl5', 'B:W11,16,17,21,22,26,29:B3,5,6,10,13,14,19', '14-18 22x15 13x22x31'],
  ['itw52e', 'W:W20,21,25,26,27,29,32:B1,4,5,7,8,13,18,19', '27-23 18x27 32x23x16'],
  ['zmky01', 'W:W13,21,24,27,28,30,31,32:B1,3,4,8,11,14,16', '24-19 16x23 27x18x9'],
  ['7909l3', 'W:W11,21,22,23,24,25,28,30:B4,6,9,13,14,15,20', '23-19 20x27 19x10x1'],
  ['f7zonz', 'B:W13,19,20,21,24,28,29,30:B1,2,6,7,11,12,14', '11-16 20x11 7x16x23'],
  ['3i4hen', 'B:W12,17,20,21,22,24,26,27:B3,6,7,8,10,11,14', '14-18 22x15 10x19x28'],
  ['309pqa', 'W:W17,18,20,22,25,28,30,32:B1,5,7,9,11,13,15,23', '20-16 11x20 18x11x2'],
  ['ut2rni', 'W:W19,20,21,22,23,26,29,31:B3,4,8,10,11,12,13,14', '19-16 12x19 23x16x7'],
  ['103zwz', 'W:W20,21,22,23,24,25,28,29:B3,4,7,10,11,13,15,16', '24-19 15x24 28x19x12'],
  ['bbgvrw', 'B:W18,19,20,23,24,25,26,30:B1,4,11,12,13,16,17,21', '17-22 26x17 13x22x29'],
  ['oltzdu', 'W:W19,20,21,23,26,27,28,30:B1,3,8,11,12,13,14,16', '19-15 11x18 20x11x4'],
  ['qma9vf', 'B:W8,14,17,18,23,24,29,31:B1,3,5,9,10,12,16,22', '10-15 18x11 9x18x27'],
  ['hcpr8d', 'W:W17,20,22,23,30:B11,12,13,16,19', '17-14 19x26 30x23 11-15 20x11'],
  ['q7i1cd', 'W:W13,19,21,22,23,32:B6,10,12,14,15', '32-28 15x24 28x19 12-16 19x12'],
  ['luybd5', 'B:W12,17,20,21,25,27,29:B1,2,3,5,11,14,19', '19-24 17x10 24x31 12-8 3x12'],
  ['xicwpc', 'B:W16,18,19,21,23,29,32:B3,7,8,10,12,13,17', '8-11 21x14 10x17 18-14 11x20'],
  ['i2q75k', 'B:W14,16,20,22,24,27,29,30:B1,3,7,8,11,13,15', '13-17 22x13 8-12 30-25 12x19x28'],
  ['pco9iv', 'W:W14,18,19,20,22,24,25,26:B5,7,8,9,10,11,12,13', '25-21 10x17 21x14 7-10 14x7'],
  ['9n1n3b', 'W:W21,22,24,25,28,29,30,32:B1,3,4,5,8,12,15,18', '24-19 15x24 22x15 24-27 32x23'],
  ['90yqsj', 'B:W13,15,18,22,23,24,25,32:B4,5,6,9,11,12,14,16', '14-17 15x8 4x11 24-19 17x26'],
  ['le0jyi', 'W:W17,21,22,23,25,28,29,32:B3,4,6,8,9,10,14,15', '23-19 15x24 28x19 14-18 22x15'],
  ['4uwjf9', 'B:W14,17,18,21,22,23,24,27:B3,5,7,8,11,15,16,20', '16-19 23x16 8-12 17-13 12x19x28'],
  ['95fjx4', 'W:W17,18,19,21,22,23,24,31:B4,6,9,10,11,12,14,20', '17-13 20x27 31x24 12-16 19x12'],
  ['to0t0w', 'B:W14,17,18,19,25,26,29,30:B2,3,5,7,8,9,11,12', '7-10 14x7 3x10 17-14 10x17'],
  ['lec0vk', 'B:W12,15,18,19,21,23,26,30:B2,3,5,6,8,9,10,16', '9-14 18x9 5x14 21-17 14x21'],
  ['ye8ner', 'W:W13,20,21,23,25,29,30,31:B4,5,6,7,10,11,12,14,24', '31-27 24x31 30-26 31x22 25x18x9x2'],
  ['1m614m', 'W:W17,19,21,24,25,27,28,30,32:B1,3,7,8,10,11,12,15,18', '27-23 18x27 32x23 12-16 19x12'],
  ['qt9uhx', 'B:W17,18,19,20,21,23,24,29,31:B3,4,5,7,8,9,10,12,14', '9-13 18x9 5x14 23-18 14x23'],
  ['3exasu', 'W:W20,21,22,23,24,25,27,29,30:B1,3,4,7,9,11,13,14,15', '20-16 11x20 22-17 13x22 25x18x11x2'],
  ['50wddn', 'B:W15,19,20,21,23,27,29,30,32:B2,3,4,6,8,10,12,14,16', '6-9 20x11 9-13 15x6 8x15x24x31'],
  ['d264lx', 'W:W21,22,23,25,27,28,30,31,32:B1,3,4,6,11,14,15,16,19', '27-24 19x26 30x23 14-18 23x14'],
  ['rovuav', 'B:W17,18,19,20,21,23,24,29,31:B2,3,5,7,8,9,10,12,14', '9-13 18x9 13x22 9-6 2x9'],
  ['uga2st', 'W:WK15,20,30,32:B8,12,22,28', '20-16 12x19 15x24 8-11 24-19 11-16 19x12'],
  ['u24lix', 'B:W17,18,20,25,29,31,32:B1,3,4,8,9,10,12', '12-16 20x11 8x15x22 25x18 9-13 17-14 10x17'],
  ['7a14hc', 'B:W10,17,21,22,23,26,28:B1,8,11,12,13,14,19', '11-15 23x16 12x19 10-7 14-18 17-14 18x25'],
  ['z8lhg5', 'B:W12,16,19,20,27,29,30:B1,3,7,8,11,17,21,22', '11-15 19x10 7x14 27-23 1-6 16-11 8x15'],
  ['g96peq', 'B:W18,19,22,24,26,27,29:B3,4,9,10,12,13,15,21', '3-8 18x11 8x15 27-23 21-25 24-20 15x24'],
  ['6chwgg', 'W:W20,21,22,23,24,25,27,29:B6,7,8,9,11,12,14,15', '22-18 15x22 25x18 6-10 24-19 9-13 18x9'],
  ['nuhbcr', 'W:W13,16,22,25,26,27,29,31,32:B1,2,4,6,7,11,14,15,20', '27-24 20x27 32x23 11x20 22-18 15x22 26x17x10x3'],
  ['dgsa8i', 'W:W17,19,20,21,23,25,26,29,32:B2,3,5,8,9,10,11,12,14', '19-16 12x19 23x16x7 2x11 17-13 8-12 13x6']
];
