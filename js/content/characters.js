// The cast. Replace these with your friends and family.
//
// Each character:
//   id        - short, lowercase, no spaces. Used for file names:  assets/img/portraits/<id>.png
//                                                                  assets/voice/<id>/02-fold.mp3, 08-winbig.mp3 ...
//   name      - shown at the table
//   tagline   - shown when choosing opponents (hidden for real people: real: true)
//   color     - placeholder portrait colour until you add a photo
//   persona   - five dials 0..1: skill, tight, aggro, bluff, tilt   (see js/core/ai.js)
//               extras: shove (bluff-shoves), pairLover, station (calls too much), checkRaiser (bets whenever it checks to him),
//               cribSkill (how good they are at cribbage when it differs from their poker skill; Mom is the family shark)
//               plus chatty: how often they talk (1 = normal, 2 = twice as mouthy, 0.5 = quiet)
//   lines     - banter per trigger. Each line is either plain text, or { text, file } where file is a
//               recording in assets/voice/<id>/ — the bubble shows the text while the clip plays, so they
//               always match. When a trigger has any recorded lines, only those are used for it.
//               e.g. fold: [{ text: "Not with that.", file: "02-fold.mp3" }, "Nope."]
//
// Triggers: greet, fold, check, call, raise, allin, winSmall, winBig, lose, badBeat, caughtBluff,
//           hurry, bustOut, rebuy, playerBust, playerWin, idle, taunt (or tauntPoker / tauntBlackjack / tauntCribbage),
//           blackjack: hit, stand, double, split, bust, blackjack, push, dealerBust
//           cribbage: cribGo, cribPeg, cribThirtyOne, cribGoodHand, cribBadHand, cribGoodCrib, cribBadCrib, cribHeels, cribGameWin, cribGameLose, cribSkunked, cribGotSkunked

export const BANKER = {
  id: 'ken', name: 'Ken', color: '#5b6b7a',
  lines: {
    welcome: [{ text: "Alright, man, here's a thousand bucks. Here's the deal: 50/50. You win, I get half.", file: '01-welcome.mp3' }],   // first launch, on the name screen
    bailout: [{ text: "Dude, my aching ass. You gotta be kidding me. Alright, here you go. If you don't win, don't come back without money.", file: '02-bailout.mp3' }],   // the first time you ask Ken for money
    bailoutAgain: [{ text: "Oh, you're fucking kidding me. I am gonna have to cut rice in half to feed my fucking kids now. Dude, here you go. Fucking don't let me down again.", file: '03-bailout-again.mp3' }],   // every time after that
    champion: [{ text: "Hell yeah, dude, we're moving on to the next chapter!", file: '04-champion.mp3' }],   // tournament win ceremony, after the claps
  },
};

export const CHARACTERS = [
  {
    id: 'nic', real: true, name: 'Nic', tagline: "Doesn't call without the goods", color: '#8a3b2a',
    persona: { skill: 0.9, tight: 0.8, aggro: 0.6, bluff: 0.15, tilt: 0.1 , cribSkill: 0.45},
    lines: {
      // recorded by Nic (assets/voice/nic/); farkle and cribbage game-loss weren't recorded, so those use the stock text
      fold: [{ text: "Not with that.", file: '07-fold-1.mp3' }, { text: "Nope.", file: '08-fold-2.mp3' }, { text: "I'll pass.", file: '09-fold-3.mp3' }],
      check: [{ text: "Check.", file: '10-check-1.mp3' }, { text: "I'll check.", file: '11-check-2.mp3' }],
      call: [{ text: "Call.", file: '12-call-1.mp3' }, { text: "I've got enough to see it.", file: '13-call-2.mp3' }],
      raise: [{ text: "Raise.", file: '14-raise-1.mp3' }, { text: "Let's see where you're at.", file: '15-raise-2.mp3' }],
      allin: [{ text: "All in.", file: '16-allin-1.mp3' }, { text: "I'm all in. Your move.", file: '17-allin-2.mp3' }],
      greet: [{ text: "Alright, let's see what you got.", file: '05-greet-1.mp3' }, { text: "Deal 'em.", file: '06-greet-2.mp3' }],
      winSmall: [{ text: "I'll take it.", file: '18-winsmall-1.mp3' }, { text: "Thank you.", file: '19-winsmall-2.mp3' }],
      winBig: [{ text: "Told you I had it.", file: '20-winbig-1.mp3' }, { text: "That's the one.", file: '21-winbig-2.mp3' }],
      lose: [{ text: "Nice hand.", file: '22-lose-1.mp3' }, { text: "Fair enough.", file: '23-lose-2.mp3' }],
      loseBig: [{ text: "Well, that's not ideal.", file: '24-losebig.mp3' }],
      badBeat: [{ text: "Wow, you've got to be kidding me.", file: '25-badbeat.mp3' }],
      caughtBluff: [{ text: "Had to try it once.", file: '26-caughtbluff.mp3' }],
      hurry: [{ text: "Take your time. Just, you know, not this much time.", file: '27-hurry-1.mp3' }, { text: "Any day.", file: '28-hurry-2.mp3' }],
      bustOut: [{ text: "Well, I'm out.", file: '29-bustout.mp3' }],
      rebuy: [{ text: "Run it back.", file: '30-rebuy.mp3' }],
      playerWin: [{ text: "Good hand. I'll get you next time.", file: '31-playerwin.mp3' }],
      playerBust: [{ text: "You have to go see Ken.", file: '32-playerbust.mp3' }],
      taunt: [{ text: "You sure about that?", file: '33-taunt.mp3' }],
      idle: [{ text: "Patience. Wait for a good one.", file: '34-idle.mp3' }],
      hit: [{ text: "Hit.", file: '35-hit.mp3' }],
      stand: [{ text: "I'll stand.", file: '36-stand.mp3' }],
      double: [{ text: "Double.", file: '37-double.mp3' }],
      split: [{ text: "Split.", file: '38-split.mp3' }],
      bust: [{ text: "Fuck. Busted. Figures.", file: '39-bust.mp3' }],
      blackjack: [{ text: "Blackjack!", file: '40-blackjack.mp3' }],
      push: [{ text: "Push.", file: '41-push.mp3' }],
      dealerBust: [{ text: "There it is!", file: '42-dealerbust.mp3' }],
      cribGo: [{ text: "Go.", file: '43-cribgo.mp3' }],
      cribGoodHand: [{ text: "Count 'em up.", file: '44-cribgoodhand.mp3' }],
      cribBadHand: [{ text: "Nothing. Great.", file: '45-cribbadhand.mp3' }],
      cribGameWin: [{ text: "Good game.", file: '46-cribgamewin.mp3' }],
      beSmart: [{ text: "Be smart.", file: '01-besmart.mp3' }],   // heads-up with you, betting, and his hand is going to win (holdemTable.maybeBeSmart)
      brutal: [{ text: "Oof, that sucks.", file: '02-brutal-1.mp3' }, { text: "Brutal.", file: '03-brutal-2.mp3' }],   // you bet big and lost at showdown (holdemTable.sympathy)
      hateToSee: [{ text: "You hate to see it.", file: '04-hatetosee.mp3' }],   // same moment, when Freddy's at the table: Freddy answers 'You really do.'
    },
  },
  {
    id: 'freddy', real: true, name: 'Freddy', tagline: 'Raises first, looks at his cards later', color: '#3a3a3a',
    persona: { skill: 0.45, tight: 0.2, aggro: 0.95, bluff: 0.85, tilt: 0.5, shove: 0.4, chatty: 1.8, checkRaiser: 1 , cribSkill: 0.2},
    lines: {
      // recorded by Fred (assets/voice/freddy/); triggers without a recording below stay text-only
      greet: [{ text: 'Oi!', file: '01-greet.mp3' }],
      fold: [{ text: 'Fold.', file: '02-fold-1.mp3' }, { text: 'Nope.', file: '03-fold-2.mp3' }],
      check: [{ text: 'Check.', file: '04-check-1.mp3' }, { text: "I'll allow it.", file: '05-check-2.mp3' }],
      raise: [{ text: 'Call it. Do it.', file: '06-raise-1.mp3' }, { text: 'Raise.', file: '07-raise-2.mp3' }],
      allin: [{ text: 'All in.', file: '08-allin-1.mp3' }, { text: 'Send it!', file: '09-allin-2.mp3' }],
      winSmall: [{ text: 'I appreciate the donations.', file: '10-winsmall-1.mp3' }, { text: "A win's a win.", file: '11-winsmall-2.mp3' }],
      winBig: [{ text: 'Whoever you think you are, I am!', file: '12-winbig-1.mp3' }, { text: 'I never lie when it comes to poker.', file: '13-winbig-2.mp3' }],
      lose: [{ text: 'I cry every time.', file: '14-lose-1.mp3' }, { text: 'Aw, biscuits.', file: '15-lose-2.mp3' }],
      badBeat: [{ text: 'I got scammed!', file: '16-badbeat-1.mp3' }, { text: 'That just hurts my heart.', file: '17-badbeat-2.mp3' }],
      caughtBluff: [{ text: 'I scammed myself.', file: '18-caughtbluff-1.mp3' }, { text: 'Ah, good call.', file: '19-caughtbluff-2.mp3' }],
      hurry: [{ text: 'Can you, like, hurry up?', file: '20-hurry-1.mp3' }, { text: 'You can just fold.', file: '21-hurry-2.mp3' }],
      bustOut: [{ text: 'I get knocked down, and I stay down.', file: '22-bust-1.mp3' }, { text: 'I busted.', file: '23-bust-2.mp3' }],
      bust: [{ text: 'I get knocked down, and I stay down.', file: '22-bust-1.mp3' }, { text: 'I busted.', file: '23-bust-2.mp3' }],   // the same two in blackjack
      rebuy: [{ text: 'Run it back!', file: '24-rebuy.mp3' }],
      playerWin: [{ text: 'Good hand.', file: '25-playerwin.mp3' }],
      playerBust: [{ text: 'Out so soon?', file: '26-playerbust-1.mp3' }, { text: "I didn't know you wanted to be the dealer.", file: '27-playerbust-2.mp3' }],
      idle: [{ text: "Next hand, I'm going all in.", file: '28-idle.mp3' }],
      // round 2 recordings (New_Recording_7, v189)
      taunt: [{ text: "That's it? That's the whole play?", file: '32-taunt-1.mp3' }, { text: "Don't hurt yourself.", file: '33-taunt-2.mp3' }, { text: "I've seen better from Kurtis.", file: '34-taunt-3.mp3' }],
      tauntPoker: [{ text: "That's it? That's the whole play?", file: '32-taunt-1.mp3' }, { text: "Don't hurt yourself.", file: '33-taunt-2.mp3' }, { text: "I've seen better from Kurtis.", file: '34-taunt-3.mp3' }],
      tauntBlackjack: [{ text: 'Bust.', file: '47-tauntblackjack.mp3' }],
      tauntCribbage: [{ text: 'Oof.', file: '60-tauntcribbage.mp3' }],
      tooMuchChecking: [{ text: 'Too much checking.', file: '29-toomuchchecking-1.mp3' }, { text: "Y'all are boring. Bet.", file: '30-toomuchchecking-2.mp3' }, { text: 'Somebody has to bet.', file: '31-toomuchchecking-3.mp3' }],
      reallyDo: [{ text: 'You really do.', file: '35-reallydo.mp3' }],   // answering Nic's 'You hate to see it.'
      call: [{ text: 'Call.', file: '36-call-1.mp3' }, { text: "Let's see it.", file: '37-call-2.mp3' }],
      loseBig: [{ text: 'Ugh. That one hurt.', file: '38-losebig-1.mp3' }, { text: 'There goes the rent.', file: '39-losebig-2.mp3' }],
      // blackjack
      hit: [{ text: 'Hit me.', file: '40-hit.mp3' }],
      stand: [{ text: "I'm good.", file: '41-stand.mp3' }],
      double: [{ text: 'Do it.', file: '42-double.mp3' }],
      split: [{ text: "Split 'em.", file: '43-split.mp3' }],
      blackjack: [{ text: 'Blackjack!', file: '44-blackjack.mp3' }],
      push: [{ text: 'Push. Fine.', file: '45-push.mp3' }],
      dealerBust: [{ text: 'Dealer busts! Pay the table!', file: '46-dealerbust.mp3' }],
      // cribbage
      cribGo: [{ text: 'Go.', file: '48-cribgo.mp3' }],
      cribPeg: [{ text: 'Fifteen two.', file: '49-cribpeg.mp3' }],
      cribThirtyOne: [{ text: 'Thirty-one for two.', file: '50-cribthirtyone.mp3' }],
      cribGoodHand: [{ text: "Count 'em up.", file: '51-cribgoodhand.mp3' }],
      cribBadHand: [{ text: 'Nineteen.', file: '52-cribbadhand.mp3' }],
      cribGoodCrib: [{ text: 'My crib delivers.', file: '53-cribgoodcrib.mp3' }],
      cribBadCrib: [{ text: 'You gave me nothing.', file: '54-cribbadcrib.mp3' }],
      cribHeels: [{ text: 'Two for his heels!', file: '55-cribheels.mp3' }],
      cribGameWin: [{ text: 'Game! Pay up.', file: '56-cribgamewin.mp3' }],
      cribGameLose: [{ text: 'Good game. Rematch?', file: '57-cribgamelose.mp3' }],
      cribSkunked: [{ text: 'Skunked!', file: '58-cribskunked.mp3' }],
      cribGotSkunked: [{ text: "Skunked. Don't tell anyone.", file: '59-cribgotskunked.mp3' }],
      // farkle
      fkRoll: [{ text: 'Come on.', file: '61-fkroll-1.mp3' }, { text: 'Come on, dice.', file: '62-fkroll-2.mp3' }],
      fkPush: [{ text: 'One more roll.', file: '63-fkpush.mp3' }],
      fkBank: [{ text: 'Banking that.', file: '64-fkbank.mp3' }],
      fkBankBig: [{ text: 'Boom. Banked.', file: '65-fkbankbig.mp3' }],
      fkHotDice: [{ text: 'Hot dice!', file: '66-fkhotdice.mp3' }],
      fkFarkle: [{ text: 'Farkle. Of course.', file: '67-fkfarkle.mp3' }],
      fkPlayerFarkle: [{ text: "Should've banked.", file: '68-fkplayerfarkle.mp3' }],
      tauntFarkle: [{ text: "Should've banked.", file: '68-fkplayerfarkle.mp3' }],
    },
  },
  {
    id: 'kurtis', real: true, name: 'Kurtis', tagline: 'Will call. Will not raise. Ever.', color: '#4a5a6a',
    persona: { skill: 0.15, tight: 0.15, aggro: 0.05, bluff: 0.02, tilt: 0.2 , cribSkill: 0.12},
    lines: {
      // recorded by Kurt (assets/voice/kurtis/); no cribbage or farkle lines, so those games use the stock text
      greet: [{ text: "Hey. Deal me in.", file: '01-greet-1.mp3' }, { text: "Alright, let's do this.", file: '02-greet-2.mp3' }],
      fold: [{ text: "Alright, fine.", file: '03-fold-1.mp3' }, { text: "Yeah, I'm out.", file: '04-fold-2.mp3' }],
      check: [{ text: "Check.", file: '05-check-1.mp3' }, { text: "I'm good.", file: '06-check-2.mp3' }],
      call: [{ text: "Sure, I'll call.", file: '07-call-1.mp3' }, { text: "Yeah, okay.", file: '08-call-2.mp3' }, { text: "Call, I guess.", file: '09-call-3.mp3' }, { text: "Why not?", file: '10-call-4.mp3' }],
      allin: [{ text: "I guess I'm all in?", file: '11-allin.mp3' }],
      winSmall: [{ text: "Hey, look at that.", file: '12-winsmall-1.mp3' }, { text: "Oh, I won?", file: '13-winsmall-2.mp3' }],
      winBig: [{ text: "Oh nice, I had that?", file: '14-winbig-1.mp3' }, { text: "Cool.", file: '15-winbig-2.mp3' }, { text: "Wait, all of that's mine?", file: '16-winbig-3.mp3' }],
      lose: [{ text: "Dang.", file: '17-lose-1.mp3' }, { text: "I thought I had something.", file: '18-lose-2.mp3' }],
      loseBig: [{ text: "Well... there goes that.", file: '19-losebig.mp3' }],
      badBeat: [{ text: "Huh. That doesn't seem right.", file: '20-badbeat.mp3' }],
      hurry: [{ text: "No rush. I'm just gonna call anyway.", file: '21-hurry-1.mp3' }, { text: "Take your time.", file: '22-hurry-2.mp3' }],
      bustOut: [{ text: "Huh. I'm out of chips.", file: '23-bustout.mp3' }],
      rebuy: [{ text: "No... one more time.", file: '24-rebuy.mp3' }],
      playerWin: [{ text: "Nice hand.", file: '25-playerwin.mp3' }],
      playerBust: [{ text: "Aw, man. Go see Ken.", file: '26-playerbust.mp3' }],
      idle: [{ text: "So... are we still playing?", file: '27-idle.mp3' }],
      hit: [{ text: "Hit me, I guess.", file: '28-hit.mp3' }],
      stand: [{ text: "I'll stay.", file: '29-stand.mp3' }],
      double: [{ text: "Double? Sure.", file: '30-double.mp3' }],
      split: [{ text: "Split 'em.", file: '31-split.mp3' }],
      bust: [{ text: "Oh. Too many.", file: '32-bust.mp3' }],
      blackjack: [{ text: "Oh nice, blackjack!", file: '33-blackjack.mp3' }],
      push: [{ text: "A tie? Cool.", file: '34-push.mp3' }],
      dealerBust: [{ text: "Hey, we all win!", file: '35-dealerbust.mp3' }],
    },
  },
  {
    id: 'nathaniel', real: true, name: 'Nathaniel', tagline: 'A pair is a pair. He\'s calling.', color: '#5a4636',
    persona: { skill: 0.4, tight: 0.75, aggro: 0.3, bluff: 0, tilt: 0.2, pairLover: 0.75 , cribSkill: 0.45},
    lines: {
      call: ['I\'ve got a pair.', 'I\'ll see it.', 'Call.', 'I mean... I have something.'],
      fold: ['Not this one.', 'Nah.', 'I\'ll wait for a real hand.'],
      check: ['Check.'],
      lose: ['Well, I had a pair.', 'Figured that might happen.'],
      winBig: ['See? The pair held.', 'Patience.'],
      raise: ['Okay, I actually have it this time.'],
    },
  },
  {
    id: 'mom', name: 'Mom', real: true, tagline: 'Happy to be here', color: '#a8506a',
    persona: { skill: 0.5, tight: 0.5, aggro: 0.55, bluff: 0.2, tilt: 0.15 , cribSkill: 0.85},
    // all recorded (Nic's New_Recording_8 + _9, v199): her hold'em lines plus her own blackjack, cribbage and farkle lines
    lines: {
      greet: [{ text: 'Hi honey!', file: '01-greet-1.mp3' }, { text: "Oh good, you're here!", file: '02-greet-2.mp3' }, { text: 'Sit, sit!', file: '03-greet-3.mp3' }],
      call: [{ text: 'Sure, why not!', file: '04-call-1.mp3' }, { text: "I'll play along.", file: '05-call-2.mp3' }, { text: 'Okay!', file: '06-call-3.mp3' }],
      check: [{ text: 'Check!', file: '07-check-1.mp3' }, { text: "Let's see one.", file: '08-check-2.mp3' }],
      raise: [{ text: "Ooh, let's make it interesting.", file: '09-raise-1.mp3' }, { text: 'A little more!', file: '10-raise-2.mp3' }, { text: 'I feel good about this one.', file: '11-raise-3.mp3' }],
      allin: [{ text: 'What the heck. All in!', file: '12-allin-1.mp3' }, { text: 'Here goes nothing!', file: '13-allin-2.mp3' }],
      fold: [{ text: 'Not for me, thanks.', file: '14-fold-1.mp3' }, { text: 'You can have that one.', file: '15-fold-2.mp3' }, { text: 'Nope! Have fun.', file: '16-fold-3.mp3' }],
      winSmall: [{ text: 'Oh, how nice!', file: '17-winsmall-1.mp3' }, { text: 'Look at that!', file: '18-winsmall-2.mp3' }],
      winBig: [{ text: 'Well would you look at that!', file: '19-winbig-1.mp3' }, { text: "Ha! I'll take it!", file: '20-winbig-2.mp3' }, { text: 'Oh my goodness!', file: '21-winbig-3.mp3' }],
      lose: [{ text: 'Oh well!', file: '22-lose-1.mp3' }, { text: "That's alright.", file: '23-lose-2.mp3' }, { text: 'Good hand, sweetie.', file: '24-lose-3.mp3' }, { text: 'You got me!', file: '25-lose-4.mp3' }],
      loseBig: [{ text: 'Damnit.', file: '26-damnit.mp3' }],
      badBeat: [{ text: 'Damnit.', file: '26-damnit.mp3' }],
      caughtBluff: [{ text: 'Oh, you caught me!', file: '27-caughtbluff-1.mp3' }, { text: 'Worth a try!', file: '28-caughtbluff-2.mp3' }],
      hurry: [{ text: 'Take your time, honey.', file: '29-hurry-1.mp3' }, { text: 'No rush!', file: '30-hurry-2.mp3' }],
      playerWin: [{ text: 'Good for you!', file: '31-playerwin-1.mp3' }, { text: 'Nice one!', file: '32-playerwin-2.mp3' }],
      playerBust: [{ text: 'Oh no! Go see Ken, honey.', file: '33-playerbust.mp3' }],
      bustOut: [{ text: 'Oh well. Damnit.', file: '34-bustout.mp3' }],
      rebuy: [{ text: 'One more time!', file: '35-rebuy.mp3' }],
      idle: [{ text: 'Anyone want a snack?', file: '36-idle-1.mp3' }, { text: "Isn't that fun?", file: '37-idle-2.mp3' }],
      hit: [{ text: 'One more, please.', file: '38-hit.mp3' }],
      stand: [{ text: "I'm happy.", file: '39-stand.mp3' }],
      bust: [{ text: 'Oh, too many!', file: '40-bust.mp3' }],
      blackjack: [{ text: 'Blackjack! Oh, how fun!', file: '41-blackjack.mp3' }],
      dealerBust: [{ text: 'Oh good!', file: '42-dealerbust.mp3' }],
      cribGo: [{ text: 'Go, honey.', file: '43-cribgo.mp3' }],
      cribPeg: [{ text: 'Fifteen two!', file: '44-cribpeg.mp3' }],
      cribThirtyOne: [{ text: 'Thirty-one!', file: '45-cribthirtyone.mp3' }],
      cribGoodHand: [{ text: "Ooh, count 'em up!", file: '46-cribgoodhand.mp3' }],
      cribGoodCrib: [{ text: "Ooh, count 'em up!", file: '46-cribgoodhand.mp3' }],
      cribBadHand: [{ text: "Well, that's nothing.", file: '47-cribbadhand.mp3' }],
      cribBadCrib: [{ text: "Well, that's nothing.", file: '47-cribbadhand.mp3' }],
      cribHeels: [{ text: 'Two for his heels!', file: '48-cribheels.mp3' }],
      cribGameWin: [{ text: "That's game, sweetie!", file: '49-cribgamewin.mp3' }],
      cribGameLose: [{ text: 'Good game, honey.', file: '50-cribgamelose.mp3' }],
      cribSkunked: [{ text: 'Oh, a skunk! Sorry, honey!', file: '51-cribskunked.mp3' }],
      cribGotSkunked: [{ text: "Oh, don't tell anyone.", file: '52-cribgotskunked.mp3' }],
      fkRoll: [{ text: 'Come on, dice!', file: '53-fkroll.mp3' }],
      fkBankBig: [{ text: 'Oh my goodness, look at that!', file: '54-fkbankbig.mp3' }],
      fkHotDice: [{ text: 'Oh my goodness, look at that!', file: '54-fkbankbig.mp3' }],
      fkFarkle: [{ text: 'Oh, darn it!', file: '55-fkfarkle.mp3' }],
      fkPlayerFarkle: [{ text: 'Oh no, honey!', file: '56-fkplayerfarkle.mp3' }],
      tauntFarkle: [{ text: 'Oh no, honey!', file: '56-fkplayerfarkle.mp3' }],
    },
  },
  {
    id: 'courtney', real: true, name: 'Courtney', tagline: 'Calls. Sees what happens.', color: '#6a4a8a',
    persona: { skill: 0.35, tight: 0.3, aggro: 0.4, bluff: 0.15, tilt: 0.3, station: 1.6, chatty: 1.1 , cribSkill: 0.2},
    lines: {
      greet: [{ text: 'Hey y\'all!', file: '01-greet.mp3' }],
      fold: [{ text: '*sigh* I fold.', file: '02-fold.mp3' }],
      check: [{ text: 'Check.', file: '03-check.mp3' }],
      call: [{ text: 'I call.', file: '04-call.mp3' }],
      raise: [{ text: 'I raise.', file: '05-raise.mp3' }],
      allin: [{ text: 'All in, baby!', file: '06-allin.mp3' }],
      winSmall: [{ text: 'Nice.', file: '07-winsmall.mp3' }],
      winBig: [{ text: 'Hell yeah!', file: '08-winbig.mp3' }],
      lose: [{ text: 'Uhuuhh.', file: '09-lose.mp3' }],
      loseBig: [{ text: 'NO!', file: '10-losebig.mp3' }],
      badBeat: [{ text: 'Damn…', file: '11-badbeat.mp3' }],
      caughtBluff: [{ text: 'Ya got me.', file: '12-caughtbluff.mp3' }],
      hurry: [{ text: 'It is not that serious.', file: '13-hurry.mp3' }],
      rebuy: [{ text: 'Better call my bank.', file: '14-rebuy.mp3' }],
      hit: [{ text: 'Hit.', file: '16-hit.mp3' }],
      stand: [{ text: 'Stand.', file: '17-stand.mp3' }],
      double: [{ text: 'Double down.', file: '18-double.mp3' }],
      split: [{ text: 'Split.', file: '19-split.mp3' }],
      bust: [{ text: 'Ouch.', file: '20-bust.mp3' }],
      blackjack: [{ text: '21!', file: '21-blackjack.mp3' }],
      push: [{ text: '*sigh* Oh well.', file: '22-push.mp3' }],
      dealerBust: [{ text: 'Haha, sucka!', file: '23-dealerbust.mp3' }],
      tauntPoker: [{ text: 'Hmm, can\'t take the heat?', file: '34-poker-taunt.mp3' }],
      tauntBlackjack: [{ text: 'No!', file: '35-blackjack-taunt.mp3' }],
    },
  },
  {
    id: 'marty', name: 'Marty', tagline: 'Never met a hand he didn\'t like', color: '#e0653a',
    persona: { skill: 0.35, tight: 0.1, aggro: 0.9, bluff: 0.65, tilt: 0.7 },
    lines: {
      raise: ['Let\'s make this interesting.', 'Pump it up!', 'Raise. Obviously.'],
      allin: ['ALL IN, BABY!', 'Push it all! Let\'s go!'],
      fold: ['Ugh. Fine.', 'Yeah, yeah, take it.'],
      winBig: ['THAT\'S what I\'m talking about!', 'Read \'em and weep!'],
      lose: ['Rigged. This game is rigged.', 'Every. Single. Time.'],
    },
  },
  {
    id: 'dot', name: 'Dot', tagline: 'Plays about four hands an hour, wins three of them', color: '#7a5ea8',
    persona: { skill: 0.75, tight: 0.95, aggro: 0.5, bluff: 0.05, tilt: 0.1 },
    lines: {
      fold: ['No thank you.', 'Not this one.', 'I\'ll wait.'],
      raise: ['I\'ll raise.', 'A little more, I think.'],
      winBig: ['Patience, dear.', 'That\'s why I wait.'],
      check: ['Check.'],
    },
  },
  {
    // Nic's best friend since they were five — family. Friendly, loves playing, a little competitive, respects the player.
    // Middle of the pack at every game, but in poker he tilts faster than anyone (tilt 0.85): one bad beat and he's
    // raising light for a while. 'tilted' plays the moment his tilt first crosses 0.5 (holdemTable).
    id: 'jon', real: true, name: 'Jon', tagline: 'Nic\'s best friend since they were five', color: '#2e7d9e',
    persona: { skill: 0.55, tight: 0.5, aggro: 0.6, bluff: 0.3, tilt: 0.85, chatty: 1.2, cribSkill: 0.55 },
    lines: {
      greet: [{ text: 'Let\'s go.', file: '01-greet-1.mp3' }, { text: 'Deal me in.', file: '02-greet-2.mp3' }],
      fold: [{ text: 'I\'m out.', file: '03-fold-1.mp3' }, { text: 'I fold.', file: '04-fold-2.mp3' }],
      check: [],   // Nic: no check line — stays quiet (an empty list means silent, not the generic lines)
      call: [{ text: 'I call.', file: '05-call.mp3' }],
      raise: [{ text: 'I raise.', file: '06-raise.mp3' }],
      allin: [{ text: 'I\'m all in.', file: '07-allin-1.mp3' }, { text: 'All in.', file: '08-allin-2.mp3' }],
      winSmall: [{ text: 'Great.', file: '09-winsmall-1.mp3' }, { text: 'That\'s it?', file: '10-winsmall-2.mp3' }],
      winBig: [{ text: 'Fuck yeah!', file: '11-winbig-1.mp3' }, { text: 'Nice.', file: '12-winbig-2.mp3' }],
      lose: [{ text: 'Shit.', file: '13-lose.mp3' }],
      loseBig: [{ text: 'Well, that sucks.', file: '14-losebig.mp3' }],
      badBeat: [{ text: 'What the fuck.', file: '15-badbeat.mp3' }],
      tilted: [{ text: 'Redo.', file: '16-tilted.mp3' }],
      caughtBluff: [{ text: 'Well, shit.', file: '17-caughtbluff.mp3' }],
      hurry: [{ text: 'Hurry the fuck up.', file: '18-hurry.mp3' }],
      rebuy: [{ text: 'Deal me in.', file: '19-rebuy.mp3' }],
      playerWin: [{ text: 'Good hand.', file: '20-playerwin.mp3' }],
      playerBust: [{ text: 'Loser.', file: '21-playerbust.mp3' }],
      taunt: [{ text: 'You sure about that?', file: '22-taunt.mp3' }],
      hit: [{ text: 'Hit.', file: '23-hit.mp3' }],
      stand: [{ text: 'Stand.', file: '24-stand.mp3' }],
      split: [{ text: 'Split.', file: '25-split.mp3' }],
      blackjack: [{ text: 'Blackjack.', file: '26-blackjack.mp3' }],
      cribGo: ['Go.'],
      cribPeg: ['That\'s two for me.'],
      cribThirtyOne: ['Thirty-one for two!'],
      cribGoodHand: ['Now that\'s a hand.'],
      cribBadHand: ['That\'s a whole lot of nothing.'],
      cribGoodCrib: ['Thanks for the crib!'],
      cribBadCrib: ['You didn\'t give me much there.'],
      cribHeels: ['Two for his heels!'],
      cribGameWin: ['Good game! That was a close one.'],
      cribGameLose: ['Good game. You got me.'],
      cribSkunked: ['Oof. That\'s a skunk.'],
      cribGotSkunked: ['Skunked. Don\'t tell Nic.'],
      fkRoll: [{ text: 'Rolling.', file: '39-fkroll.mp3' }],
      fkFarkle: [{ text: 'Farkle.', file: '40-fkfarkle.mp3' }],
      fkHotDice: [{ text: 'Hot dice.', file: '41-fkhotdice.mp3' }],
      fkBank: [{ text: 'Bank it.', file: '42-fkbank.mp3' }],
      fkBankBig: [{ text: 'Banking that.', file: '43-fkbankbig.mp3' }],
      fkPush: [{ text: 'Rolling again.', file: '44-fkpush.mp3' }],
      tauntFarkle: [{ text: 'Farkle.', file: '45-tauntfarkle.mp3' }],
    },
  },
  {
    // Caleb — Dad's grandson, Nic's nephew (an adult). A lucky beginner: loose and passive, calls far too much (station),
    // rarely raises or bluffs, so he's easy to beat most nights — but calling everything means he sometimes rivers a
    // monster. Doesn't say much: most triggers are empty lists = silent (chatty was 0.5; 1.3 since v192 so the lines he has come up more). When something good happens he
    // chuckles; when something bad happens to the player (Dad) he laughs: 'Haha.' Replaced the placeholder Vee in v188.
    id: 'caleb', real: true, name: 'Caleb', tagline: 'Dad\'s grandson. Calls everything, somehow wins.', color: '#3a7bd5',
    persona: { skill: 0.3, tight: 0.25, aggro: 0.25, bluff: 0.08, tilt: 0.15, station: 1.6, chatty: 1.3, cribSkill: 0.25 },
    lines: {
      greet: [{ text: 'Yooo.', file: '01-greet.mp3' }],
      fold: [], check: [], call: [], raise: [],
      allin: [{ text: 'All in, I guess.', file: '02-allin.mp3' }],
      winSmall: [{ text: 'Heh.', file: '03-winsmall.mp3' }],
      winBig: [{ text: 'Let\'s gooooo!', file: '04-winbig.mp3' }],
      lose: [], loseBig: [{ text: 'Dang, noooooooo.', file: '05-losebig-1.mp3' }, { text: 'Dammmnnn.', file: '06-losebig-2.mp3' }],
      badBeat: [{ text: 'Oh, come on.', file: '07-badbeat.mp3' }],
      caughtBluff: [{ text: 'Heh heh. Yeah.', file: '08-caughtbluff.mp3' }],
      hurry: [], idle: [], tooMuchChecking: [],
      bustOut: [{ text: 'Well, I\'m out.', file: '09-bustout.mp3' }],
      rebuy: [{ text: 'One more time.', file: '10-rebuy.mp3' }],
      playerWin: [{ text: 'Nice.', file: '11-playerwin.mp3' }],
      // something bad happens to the player (Dad): he laughs
      playerBust: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }],
      taunt: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }],
      tauntPoker: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }], tauntBlackjack: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }], tauntCribbage: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }], tauntFarkle: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }],
      fkPlayerFarkle: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }],
      // blackjack
      hit: [], stand: [], double: [], split: [],
      bust: [{ text: 'Oh well.', file: '14-bust.mp3' }],
      blackjack: [{ text: 'Heh. Blackjack.', file: '15-blackjack.mp3' }],
      push: [],
      dealerBust: [{ text: 'Heh.', file: '16-dealerbust.mp3' }],
      // cribbage
      cribGo: [{ text: 'Go.', file: '17-cribgo.mp3' }],
      cribPeg: [], cribThirtyOne: [{ text: 'Heh. Thirty-one.', file: '18-cribthirtyone.mp3' }],
      cribGoodHand: [{ text: 'Heh heh.', file: '19-cribgoodhand.mp3' }],
      cribBadHand: [], cribGoodCrib: [{ text: 'Heh heh.', file: '19-cribgoodhand.mp3' }], cribBadCrib: [],
      cribHeels: [{ text: 'Two for his heels.', file: '20-cribheels.mp3' }],
      cribGameWin: [{ text: 'Heh. Good game.', file: '21-cribgamewin.mp3' }],
      cribGameLose: [{ text: 'Good game.', file: '22-cribgamelose.mp3' }],
      cribSkunked: [{ text: 'Haha.', file: '12-haha-1.mp3' }, { text: 'Haha.', file: '13-haha-2.mp3' }],
      cribGotSkunked: [{ text: 'Dang.', file: '23-cribgotskunked.mp3' }],
      // farkle
      fkRoll: [], fkPush: [], fkBank: [],
      fkFarkle: [{ text: 'Oh well.', file: '24-fkfarkle.mp3' }],
      fkHotDice: [{ text: 'Heh.', file: '25-fkhotdice.mp3' }],
      fkBankBig: [{ text: 'Heh.', file: '25-fkhotdice.mp3' }],
    },
  },
];

// Retired cast ids still found in old saves (a table or tournament saved with Rico at it) come back as who replaced them.
const RETIRED = { rico: 'jon', vee: 'caleb' };
export function characterById(id) { return CHARACTERS.find((c) => c.id === (RETIRED[id] || id)); }
