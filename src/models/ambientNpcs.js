import { updateRigClothAndSprings } from '../core/clothPhysics.js';
import { overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { resolveWorldCollision } from '../world/collision.js';
import { getTerrainHeight } from '../world/topography.js';
import { createJoseonCharacter, setCharacterLodMode, updateCharacterBlink } from './characterBuilder.js';

// 10 Environmental Joseon Villagers, Patrol Guards, Scholars, Herbalists & Children with 24-Hour Daily Routines
export const ambientNpcs = [];

const AMBIENT_DEFS = [
  {
    id: 'amb_sunja',
    name: 'Auntie Sun-ja',
    role: 'Miryang Villager',
    seal: '촌',
    speed: 1.75,
    look: { coat: 0x6b7b5c, trim: 0xf0e2c8, skirt: true, prop: 'basket' },
    schedule: {
      dawn: [{ x: -1.4, z: 21.8, act: 'Drawing fresh water at the Well' }, { x: 4.2, z: 25.4, act: 'Sweeping market square' }],
      day: [{ x: 4.2, z: 25.8, act: 'Browsing market stalls' }, { x: -4.2, z: 25.8, act: 'Chatting with Weaver Ok-bun' }],
      dusk: [{ x: 8.6, z: 18.0, act: 'Lighting evening prayers at Clinic' }],
      night: [{ x: 10.2, z: 30.8, act: 'Resting by warm Hanok lanterns' }]
    },
    chatter: {
      dawn: ['Fresh morning water... wait, why does the rope smell of cinnabar?', 'May the river stay cool today.'],
      day: ['Ok-bun’s herbal sachets help the children sleep.', 'Have you heard? A rare peddler opens a stall after dusk!'],
      dusk: ['Light the Seokdeung lanterns before night falls.', 'Three lanterns burn for Miryang’s sick tonight.'],
      night: ['Stay warm by the Hanok eaves.', 'Did you see Peddler Im’s purple lantern glowing in the square?']
    }
  },
  {
    id: 'amb_minho',
    name: 'Apprentice Min-ho',
    role: 'Clinic Herbalist',
    seal: '약',
    speed: 2.0,
    look: { coat: 0x3b6e64, trim: 0xe2d5b8, prop: 'basket' },
    schedule: {
      dawn: [{ x: 8.4, z: 12.2, act: 'Hanging herbs to dry' }, { x: 8.8, z: 17.6, act: 'Checking Seo-yeon’s mortar' }],
      day: [{ x: 15.8, z: 6.2, act: 'Gathering wild Moon-Root' }, { x: 8.4, z: 12.2, act: 'Sorting medicinal bundles' }],
      dusk: [{ x: 8.8, z: 17.6, act: 'Steeping evening decoctions' }],
      night: [{ x: 8.6, z: 16.6, act: 'Keeping night watch at the Clinic' }]
    },
    chatter: {
      dawn: ['Moon-Root Ginseng keeps its potency best when picked at dawn.', 'Healer Seo-yeon hasn’t slept since Day 1.'],
      day: ['Simmering elixirs carefully yields extra bottles!', 'Ash-Bloom Mugwort grows thicker across the western bridge.'],
      dusk: ['The evening brew is nearly ready.', 'Drink Blight-Ward Elixir before entering the Sunken Kilns!'],
      night: ['Keeping the clinic braziers steady through the night.', 'Thank heavens you are unaffected by the ember-fever.']
    }
  },
  {
    id: 'amb_dohyun',
    name: 'Watchman Do-hyun',
    role: 'Miryang Night Watch',
    seal: '순',
    speed: 2.2,
    carriesNightLantern: true,
    look: { coat: 0x263547, trim: 0xc83b32, hat: 'gat', prop: 'hwando', lantern: true },
    schedule: {
      dawn: [{ x: -3.5, z: 4.5, act: 'Guarding the Jangseung Gate' }, { x: 3.5, z: 4.5, act: 'Inspecting North Road' }],
      day: [{ x: -3.5, z: 4.5, act: 'Watching the village road' }, { x: -16.5, z: -1.0, act: 'Checking Hongyegyo approach' }],
      dusk: [{ x: -4.2, z: 17.2, act: 'Lighting evening watch lantern' }, { x: 4.2, z: 10.5, act: 'Patrolling village square' }],
      night: [
        { x: -3.4, z: 25.2, act: 'Night patrol — South Square' },
        { x: 4.2, z: 11.0, act: 'Night patrol — North Gate' },
        { x: -3.5, z: 4.2, act: 'Night patrol — Jangseung Totems' }
      ]
    },
    chatter: {
      dawn: ['All quiet along the North Road at dawn.', 'Keep your blade honed—Ash Husks roam west of the river.'],
      day: ['I heard a hidden Jangseung Shrine stands up the northern riverbend!', 'Watch for golden glints before enemy strikes—parry them!'],
      dusk: ['Lanterns up! Watch the shadows past the bridge.', 'Peddler Im will set up his Night Market stall soon.'],
      night: ['All’s well in Miryang! Stay within the lantern light.', 'My Cheongsachorong keeps the chill away on night patrol.']
    }
  },
  {
    id: 'amb_jeongwoo',
    name: 'Scholar Jeong-woo',
    role: 'Seowon Confucian Scholar',
    seal: '학',
    speed: 1.65,
    look: { coat: 0xd8cdb8, trim: 0x2a4566, hat: 'gat', prop: 'scroll' },
    schedule: {
      dawn: [{ x: 3.2, z: 24.4, act: 'Reciting morning classics' }, { x: 9.2, z: 24.8, act: 'Discussing court news' }],
      day: [{ x: 1.8, z: -38.0, act: 'Traveling the Royal Road' }, { x: 1.6, z: 21.8, act: 'Studying village inscriptions' }],
      dusk: [{ x: -19.0, z: 3.0, act: 'Admiring dusk over the river' }],
      night: [{ x: 1.8, z: 22.6, act: 'Reading scrolls by the Waystone' }]
    },
    chatter: {
      dawn: ['The ancients wrote of Five-Element harmony: Water, Wood, Fire.', 'Lady Yoon Seo-ha knows more about Gyeongbok than she lets on.'],
      day: ['Why would Chief Minister Cho silence the Royal Medicine Bureau?', 'Four ancient Jangseung Shrines lie hidden in Joseon’s hills.'],
      dusk: ['Look how the Yudeung lanterns drift upon the dusk river...', 'Even in dark days, Joseon’s beauty endures.'],
      night: ['Starlight over Miryang... may Day 7 never claim this valley.', 'The celadon Waystone hums softly after midnight.']
    }
  },
  {
    id: 'amb_jimin',
    name: 'Young Ji-min',
    role: 'Village Child',
    seal: '동',
    speed: 2.55,
    look: { coat: 0xc95b6c, trim: 0xf6d58e, scale: 0.72 },
    schedule: {
      dawn: [{ x: -2.6, z: 24.8, act: 'Waking up in the square' }, { x: 1.2, z: 23.4, act: 'Chasing falling blossoms' }],
      day: [
        { x: -2.4, z: 25.2, act: 'Catching cherry petals' },
        { x: 4.0, z: 20.5, act: 'Playing tag near the clinic' },
        { x: -2.0, z: 16.5, act: 'Watching Master Jang’s sparks' }
      ],
      dusk: [{ x: -5.2, z: 31.2, act: 'Heading home before dark' }],
      night: [{ x: -9.8, z: 31.4, act: 'Listening to bedtime folktales' }]
    },
    chatter: {
      dawn: ['Look! Pink petals are falling everywhere!', 'Are you a real royal swordsman?!'],
      day: ['Master Jang’s forge sparks fly like fireflies!', 'Catch a Spirit Koi for me, please!'],
      dusk: ['Mother says I must come inside when the red lanterns light.', 'Goodnight, traveler!'],
      night: ['Shh... I’m peeking out at the purple Night Market lantern!', 'The fireflies look like tiny stars!']
    }
  },
  {
    id: 'amb_guk',
    name: 'Apprentice Guk',
    role: 'Smithy Apprentice',
    seal: '철',
    speed: 1.9,
    look: { coat: 0x4b382c, trim: 0xd9ae59, prop: 'hammer' },
    schedule: {
      dawn: [{ x: -7.2, z: 14.5, act: 'Stoking Master Jang’s hearth' }],
      day: [{ x: -7.2, z: 14.5, act: 'Pumping the forge bellows' }, { x: -13.6, z: 21.8, act: 'Hauling Miryang iron ore' }],
      dusk: [{ x: -3.2, z: 19.4, act: 'Cooling off by the well' }],
      night: [{ x: -7.6, z: 15.2, act: 'Banking the forge coals' }]
    },
    chatter: {
      dawn: ['Phew! Getting the charcoal white-hot before Master Jang strikes!', 'Bring Celadon Jade to temper past +2!'],
      day: ['Hit the anvil right on the golden ring for a Masterwork Surge!', 'Master Jang can forge Jangchang spears and Gakgung bows too!'],
      dusk: ['My arms ache, yet the forge fire feels comforting.', 'Salvage spare loot in your Satchel whenever you run low on iron.'],
      night: ['Coals banked till sunrise.', 'Even at night the smithy hearth warms the lane.']
    }
  },
  {
    id: 'amb_dalsoo',
    name: 'Angler Dal-soo',
    role: 'River Fisherman',
    seal: '어',
    speed: 1.85,
    look: { coat: 0x455a66, trim: 0xc9b898, hat: 'satgat', prop: 'staff' },
    schedule: {
      dawn: [{ x: -21.2, z: 6.0, act: 'Checking morning nets' }, { x: -24.2, z: 6.0, act: 'Walking to the dock' }],
      day: [{ x: -26.5, z: 6.0, act: 'Watching Spirit Koi leap' }, { x: -20.8, z: -1.5, act: 'Admiring Hongyegyo Bridge' }],
      dusk: [{ x: -23.0, z: 5.8, act: 'Floating a wish lantern' }],
      night: [{ x: -11.5, z: 25.8, act: 'Returning to Miryang village' }]
    },
    chatter: {
      dawn: ['Spirit Koi bite best when you reel smoothly inside the golden band!', 'Wait for a Moonlight Pearl—worth its weight in gold!'],
      day: ['Higher Fishing Mastery widens your golden catch zone!', 'A shrine sits tucked further north along this riverbank.'],
      dusk: ['The Yudeung lanterns carry our prayers downriver.', 'Rest easy tonight, friend.'],
      night: ['The river mist rises thick after dark.', 'Good evening from the Miryang square!']
    }
  },
  {
    id: 'amb_haerin',
    name: 'Peddler Hae-rin',
    role: 'Silk & Pottery Merchant',
    seal: '상',
    speed: 1.75,
    look: { coat: 0x8f4354, trim: 0xf6d58e, skirt: true },
    schedule: {
      dawn: [{ x: 5.4, z: 25.8, act: 'Arranging celadon bowls' }],
      day: [{ x: 5.4, z: 25.8, act: 'Calling to market shoppers' }, { x: -5.4, z: 25.8, act: 'Trading silk bolts' }],
      dusk: [{ x: 2.0, z: 24.8, act: 'Greeting Night Market arrivals' }],
      night: [{ x: 1.6, z: 28.8, act: 'Admiring Peddler Im’s rare curios' }]
    },
    chatter: {
      dawn: ['Finest Miryang silk and celadon bowls!', 'Trade slowed since the outbreak began...'],
      day: ['If you clear the Hall of Nine Cinders, the whole province will sing your name!', 'Give companions their Loved gifts for twice the Inyeon affinity!'],
      dusk: ['Peddler Im’s Night Market opens at 19:00—don’t miss his rare weapons!', 'Tap the Sun Dial if you wish to wait until nightfall.'],
      night: ['Peddler Im carries spears, horn bows, and Moonlight Pearls!', 'Night markets bring hope back to Miryang.']
    }
  },
  {
    id: 'amb_palace_han',
    name: 'Royal Guard Han',
    role: 'Gyeongbok Sentry',
    seal: '금',
    speed: 2.1,
    carriesNightLantern: true,
    look: { coat: 0x82221e, trim: 0xf6d58e, hat: 'gat', prop: 'hwando', lantern: true },
    schedule: {
      dawn: [{ x: -3.4, z: -66.0, act: 'Morning watch at Palace Courtyard' }, { x: 3.4, z: -66.0, act: 'Inspecting royal steps' }],
      day: [{ x: -3.4, z: -74.0, act: 'Standing guard by rank stones' }, { x: 3.4, z: -74.0, act: 'Patrolling Gyeongbok terrace' }],
      dusk: [{ x: -3.4, z: -78.0, act: 'Lighting palace lanterns' }],
      night: [{ x: -3.4, z: -68.0, act: 'Night watch — South Gate' }, { x: 3.4, z: -79.0, act: 'Night watch — Geunjeongjeon' }]
    },
    chatter: {
      dawn: ['The Crown Prince awaits true proof from Miryang.', 'Stand tall in the royal courtyard.'],
      day: ['Rumor says an unmarked shrine lies among the pines east of the palace.', 'Lord Cho’s faction watches every step we take.'],
      dusk: ['Dusk falls over Geunjeongjeon.', 'Only the pure-hearted may unseal the courtyard braziers.'],
      night: ['Hold your lantern high—shadow assassins prowl the Forbidden Archive.', 'For His Highness, Prince Yi Hwan!']
    }
  },
  {
    id: 'amb_yeon',
    name: 'Grandmother Yeon',
    role: 'Village Elder',
    seal: '로',
    speed: 1.3,
    look: { coat: 0x7c7468, trim: 0xf0e2c8, skirt: true, prop: 'staff' },
    schedule: {
      dawn: [{ x: 10.6, z: 30.2, act: 'Warming in morning sunlight' }],
      day: [{ x: 3.2, z: 27.4, act: 'Strolling past the market' }, { x: 10.6, z: 30.2, act: 'Tending courtyard jars' }],
      dusk: [{ x: 8.6, z: 21.0, act: 'Checking on the clinic patients' }],
      night: [{ x: 10.8, z: 30.6, act: 'Resting indoors by hearthlight' }]
    },
    chatter: {
      dawn: ['Ah, twenty winters ago a royal physician carried a glowing infant to Miryang...', 'Your kindness reminds me of old Joseon.'],
      day: ['Bless you for aiding Miryang’s folk.', 'If you seek truth, speak often with Lady Yoon Seo-ha.'],
      dusk: ['Seven days pass swiftly as cherry blossoms in wind.', 'Come back safely from the northern palace, child.'],
      night: ['May the ancestors guard your steps tonight.', 'Rest well when the moon is high.']
    }
  }
];

const PROLOGUE_CHATTER = {
  amb_sunja: [
    'Good morning! Miryang’s well water tastes cool and sweet today—perfect for brewing Lantern Eve barley tea.',
    'Everyone is busy sweeping the square before dusk. Have you seen how bright the cherry blossoms look?'
  ],
  amb_minho: [
    'Healer Seo-yeon asked me to dry extra Moon-Root bundles for tonight’s festival guests!',
    'Fresh herbs grow best along the clinic fence and the sunlit river meadow.'
  ],
  amb_dohyun: [
    'Scout Jin-ho is looking for you over by the Sparring Post—wants to see your Hwando and horn-bow form!',
    'A quiet Lantern Eve so far, though three heavily guarded royal wagons rattled north past dawn.'
  ],
  amb_jeongwoo: [
    'Ah, a splendid autumn morning! Look how the mountain mist parts over Miryang River.',
    'Strange... a royal seal from Chief Minister Cho’s bureau passed through the valley road this morning.'
  ],
  amb_jimin: [
    'Wheee! Catch a falling blossom before it hits the cobblestones and your Lantern Eve wish comes true!',
    'Are you training with Captain Jin-ho today? Show me a sword spin!'
  ],
  amb_guk: [
    'Master Jang’s hearth is roaring bright for the festival! Drop by once you mine some fresh Miryang iron.',
    'Nothing rings sweeter than a freshly tempered Hwando blade on a cool autumn morning.'
  ],
  amb_dalsoo: [
    'The river carp are leaping high by the dock today! Toss a line if you want to test your angling wrist.',
    'Wait till dusk—once we float the Yudeung wish lanterns, the whole Miryang River glows like liquid gold.'
  ],
  amb_haerin: [
    'Fresh crimson persimmons, Miryang pears, and painted silk fans—finest goods for Lantern Eve!',
    'If you stay up past sunset, my old rival Peddler Im sets up his violet Night Market stall right behind ours!'
  ],
  amb_palace_han: [
    'The northern road stays quiet for now, traveler. Honor the crown on this autumn festival.',
    'Even here at Gyeongbok’s gates, rumors travel fast from Miryang Valley.'
  ],
  amb_yeon: [
    'Ah, it warms these old bones to see Miryang lively before Lantern Eve.',
    'Twenty winters ago you came to this valley wrapped in celadon silk... may the heavens always keep you safe.'
  ]
};

const AMBIENT_RUMORS = {
  amb_sunja: 'Folk say if you offer a prayer at the four ancient Jangseung Shrines hidden around the valley, their guardian spirits permanently strengthen your Qi.',
  amb_minho: 'Tip from the clinic: when simmering an elixir or forging at the anvil, timing your strike inside the golden glow can double your yield!',
  amb_dohyun: 'Watch an enemy’s weapon glint closely: a golden flash can be deflected with Chyeonaegi Parry, while a crimson glare must be dodged with Shadowstep!',
  amb_jeongwoo: 'Old temple inscriptions mention a Five-Element order—Water nourishes Wood, and Wood kindles Fire. Keep that sequence in mind if you find ancient plinths.',
  amb_jimin: 'Sometimes at night I peek out the window and see glowing fireflies dancing by the weeping willows along the river!',
  amb_guk: 'Shielded Royal Halberdiers shrug off most saber cuts from the front—either swap to a long Jangchang war spear or step behind them with Shadowstep!',
  amb_dalsoo: 'Higher Fishing Mastery widens the golden catch band on your line—and if fortune smiles, you might reel in a rare Moonlight Pearl.',
  amb_haerin: 'Every companion has a favorite gift—bring Healer Seo-yeon Moon-Root Ginseng or Master Jang Miryang Coal to deepen your Inyeon bond twice as fast!',
  amb_palace_han: 'Chief Minister Cho’s carriages have been coming and going from the eastern kiln road under locked tarps. Something smells off.',
  amb_yeon: 'Your immunity to heat and fever is no accident, child. Gather every clue scroll you uncover and bring them to Lady Yoon Seo-ha.'
};

function getPhaseKey(hour) {
  if (hour >= 5.5 && hour < 8.5) return 'dawn';
  if (hour >= 8.5 && hour < 17.0) return 'day';
  if (hour >= 17.0 && hour < 19.5) return 'dusk';
  return 'night';
}

export function buildAmbientNpcs() {
  for (const def of AMBIENT_DEFS) {
    const startPt = def.schedule.day[0];
    const rig = createJoseonCharacter({ ...def.look, lowDetail: true });
    const y = getTerrainHeight(startPt.x, startPt.z);
    rig.root.position.set(startPt.x, y, startPt.z);
    overworldGroup.add(rig.root);

    ambientNpcs.push({
      ...def,
      rig,
      x: startPt.x,
      z: startPt.z,
      y,
      facing: 0,
      wpIdx: 0,
      waitTimer: 1 + Math.random() * 4,
      animT: Math.random() * 6,
      speech: '',
      speechTimer: 0.5 + Math.random() * 3.5,
      speechShowTimer: 0,
      currentActivity: startPt.act,
      isAmbient: true
    });
  }
}

export function getAmbientNpcDialogueText(npc) {
  if (state.prologueStep < 7) {
    const pPool = PROLOGUE_CHATTER[npc.id] || npc.chatter.day;
    const line = pPool[Math.floor(Math.random() * pPool.length)];
    return `"${line}"`;
  }
  const phase = getPhaseKey(state.timeOfDay);
  const pool = npc.chatter[phase] || npc.chatter.day;
  const line = pool[Math.floor(Math.random() * pool.length)];
  const dayNote =
    state.storyStep >= 12
      ? '\n\nThe Ashfall is finally over—Miryang celebrates your courage!'
      : state.storyStep >= 8
        ? '\n\nThe ash haze grows thicker each evening... please hurry to Gyeongbok!'
        : '';
  return `"${line}"${dayNote}`;
}

export function getAmbientNpcRumorText(npc) {
  return `"${AMBIENT_RUMORS[npc.id] || 'Keep your eyes sharp and your lantern bright along the valley roads!'}"`;
}

export function updateAmbientNpcs(dt, player) {
  const phase = getPhaseKey(state.timeOfDay);
  const isNight = phase === 'night' || phase === 'dusk';
  const lerp = (a, b, t) => a + (b - a) * t;
  const poseSmooth = 1 - Math.exp(-11 * dt);
  const turnSmooth = 1 - Math.exp(-6.5 * dt);

  for (const n of ambientNpcs) {
    const route = n.schedule[phase] || n.schedule.day;
    if (n.wpIdx >= route.length) n.wpIdx = 0;
    const target = route[n.wpIdx];
    n.currentActivity = target.act;
    if (n.curSpeed === undefined) {
      n.curSpeed = 0;
      n.stridePhase = Math.random() * 6.28;
    }

    // Show handheld lantern only at dusk & night for patrol guards
    if (n.rig.handLantern) {
      n.rig.handLantern.visible = isNight;
    }

    const dxP = player.x - n.x;
    const dzP = player.z - n.z;
    const distP = Math.hypot(dxP, dzP);
    const angToPlayer = Math.atan2(dxP, dzP);
    n.animT += dt;

    let desiredSpeed = 0;
    let targetFacing = n.facing;

    // Pause and face protagonist politely when very close
    if (distP < 3.4) {
      targetFacing = angToPlayer;
      desiredSpeed = 0;
    } else {
      const dx = target.x - n.x;
      const dz = target.z - n.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.35) {
        targetFacing = Math.atan2(dx, dz);
        // Smooth arrival slowdown within 1.4m of waypoint
        desiredSpeed = n.speed * Math.min(1, d / 1.4);
      } else {
        desiredSpeed = 0;
        n.waitTimer -= dt;
        if (n.waitTimer <= 0) {
          n.waitTimer = 4.5 + Math.random() * 5.5;
          n.wpIdx = (n.wpIdx + 1) % route.length;
        }
      }
    }

    // Smooth shortest-arc turning + acceleration/deceleration
    let fDiff = targetFacing - n.facing;
    while (fDiff > Math.PI) fDiff -= Math.PI * 2;
    while (fDiff < -Math.PI) fDiff += Math.PI * 2;
    n.facing += fDiff * turnSmooth;

    n.curSpeed = lerp(n.curSpeed, desiredSpeed, 1 - Math.exp(-5.5 * dt));
    if (n.curSpeed > 0.04) {
      const dx = target.x - n.x;
      const dz = target.z - n.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1) {
        const step = Math.min(d, n.curSpeed * dt);
        n.x += (dx / d) * step;
        n.z += (dz / d) * step;
        resolveWorldCollision(n, 0.45, false);
      }
      n.stridePhase += dt * (4.8 + (n.curSpeed / Math.max(1, n.speed)) * 3.2);
    }

    // Distance Visibility Culling (>68m) + 2-Draw-Call Silhouette LOD (>19m): cuts Miryang draw calls dramatically!
    if (distP > 68) {
      n.rig.root.visible = false;
      continue;
    }
    n.rig.root.visible = true;
    if (distP > 16) {
      setCharacterLodMode(n.rig, true);
      n.y = getTerrainHeight(n.x, n.z);
      const walkBob = n.curSpeed > 0.08 ? Math.abs(Math.sin(n.stridePhase)) * 0.045 : 0;
      n.rig.root.position.set(n.x, n.y + walkBob, n.z);
      n.rig.root.rotation.y = n.facing;
      if (n.rig.lodProxy) {
        n.rig.lodProxy.rotation.z = n.curSpeed > 0.08 ? Math.sin(n.stridePhase) * 0.035 : 0;
      }
      continue;
    }
    setCharacterLodMode(n.rig, false);

    const speedNorm = Math.min(1.1, n.curSpeed / Math.max(1.2, n.speed));
    const sw = Math.sin(n.stridePhase) * 0.56 * speedNorm;
    const isTalking = n.speechShowTimer > 0;
    const lanternUp = Boolean(n.rig.handLantern?.visible);

    // Smoothly articulated legs, knees, ankles, arms, elbows & wrists
    n.rig.leftLeg.rotation.x = lerp(n.rig.leftLeg.rotation.x, sw, poseSmooth);
    n.rig.rightLeg.rotation.x = lerp(n.rig.rightLeg.rotation.x, -sw, poseSmooth);
    if (n.rig.leftShin) {
      n.rig.leftShin.rotation.x = lerp(
        n.rig.leftShin.rotation.x,
        speedNorm > 0.05 ? Math.max(0, -Math.sin(n.stridePhase) * 0.56 * speedNorm) + 0.04 : 0.04,
        poseSmooth
      );
      n.rig.rightShin.rotation.x = lerp(
        n.rig.rightShin.rotation.x,
        speedNorm > 0.05 ? Math.max(0, Math.sin(n.stridePhase) * 0.56 * speedNorm) + 0.04 : 0.04,
        poseSmooth
      );
    }
    if (n.rig.leftFoot) {
      const lFootX = speedNorm > 0.05 ? Math.sin(n.stridePhase - 0.85) * 0.32 * speedNorm : 0;
      const rFootX = speedNorm > 0.05 ? -Math.sin(n.stridePhase - 0.85) * 0.32 * speedNorm : 0;
      n.rig.leftFoot.rotation.x = lerp(n.rig.leftFoot.rotation.x, lFootX, poseSmooth);
      n.rig.rightFoot.rotation.x = lerp(n.rig.rightFoot.rotation.x, rFootX, poseSmooth);
    }

    const talkWave = isTalking ? Math.sin(n.animT * 5.2) * 0.16 : 0;
    const targetLArmX = lanternUp ? -0.66 + Math.sin(n.animT * 2.1) * 0.06 : -sw * 0.55 - (isTalking ? 0.22 - talkWave * 0.5 : 0);
    const targetRArmX = speedNorm > 0.08 ? sw * 0.55 : isTalking ? -0.34 + talkWave : Math.sin(n.animT * 1.9) * 0.06 - 0.08;
    const targetLForeX = lanternUp ? -0.45 : -0.26 - Math.max(0, sw) * 0.26;
    const targetRForeX = isTalking ? -0.58 + talkWave * 0.7 : -0.28 - Math.max(0, -sw) * 0.26;

    n.rig.leftArm.rotation.x = lerp(n.rig.leftArm.rotation.x, targetLArmX, poseSmooth);
    n.rig.rightArm.rotation.x = lerp(n.rig.rightArm.rotation.x, targetRArmX, poseSmooth);
    if (n.rig.leftForearm) {
      n.rig.leftForearm.rotation.x = lerp(n.rig.leftForearm.rotation.x, targetLForeX, poseSmooth);
    }
    if (n.rig.rightForearm) {
      n.rig.rightForearm.rotation.x = lerp(n.rig.rightForearm.rotation.x, targetRForeX, poseSmooth);
    }
    if (n.rig.leftWrist) {
      // Keep patrol Cheongsachorong lanterns upright while walking!
      const lWristX = lanternUp ? -(n.rig.leftArm.rotation.x + n.rig.leftForearm.rotation.x) * 0.85 : Math.sin(n.stridePhase) * 0.12 * speedNorm;
      n.rig.leftWrist.rotation.x = lerp(n.rig.leftWrist.rotation.x, lWristX, poseSmooth);
    }
    if (n.rig.rightWrist) {
      const rWristX = isTalking ? Math.sin(n.animT * 5.2 + 0.6) * 0.28 : -Math.sin(n.stridePhase) * 0.12 * speedNorm;
      n.rig.rightWrist.rotation.x = lerp(n.rig.rightWrist.rotation.x, rWristX, poseSmooth);
    }

    // Natural split-spine locomotion (pelvis hip sway + counter-twisting upper spine & breathing!)
    const hipBase = n.rig.hipBaseY ?? 0.94;
    const breathWave = Math.sin(n.animT * 2.2);
    const targetTorsoY =
      hipBase + Math.abs(Math.sin(n.stridePhase)) * 0.036 * speedNorm + breathWave * 0.011 * (1 - speedNorm);
    n.rig.torso.position.y = lerp(n.rig.torso.position.y, targetTorsoY, poseSmooth);
    n.rig.torso.rotation.y = lerp(n.rig.torso.rotation.y, Math.sin(n.stridePhase) * 0.08 * speedNorm, poseSmooth);
    n.rig.torso.rotation.z = lerp(n.rig.torso.rotation.z, -Math.sin(n.stridePhase) * 0.042 * speedNorm, poseSmooth);

    if (n.rig.chestPivot) {
      n.rig.chestPivot.rotation.x = lerp(
        n.rig.chestPivot.rotation.x,
        0.075 * speedNorm + breathWave * 0.02 * (1 - speedNorm) + (isTalking ? 0.04 : 0),
        poseSmooth
      );
      n.rig.chestPivot.rotation.y = lerp(
        n.rig.chestPivot.rotation.y,
        -Math.sin(n.stridePhase) * 0.15 * speedNorm + (isTalking ? Math.sin(n.animT * 2.4) * 0.06 : 0),
        poseSmooth
      );
      n.rig.chestPivot.rotation.z = lerp(n.rig.chestPivot.rotation.z, Math.sin(n.stridePhase) * 0.032 * speedNorm, poseSmooth);
      n.rig.chestPivot.scale.y = 1 + breathWave * 0.010 * (1 - speedNorm);
    } else {
      n.rig.torso.rotation.x = lerp(n.rig.torso.rotation.x, 0.07 * speedNorm, poseSmooth);
    }

    // Polite head glance toward protagonist split naturally across neckPivot + head
    if (n.rig.head) {
      let headY = Math.sin(n.animT * 0.7) * 0.12;
      if (distP < 7.5) {
        let hDiff = angToPlayer - n.facing;
        while (hDiff > Math.PI) hDiff -= Math.PI * 2;
        while (hDiff < -Math.PI) hDiff += Math.PI * 2;
        headY = Math.max(-0.55, Math.min(0.55, hDiff));
      }
      const headX = isTalking ? Math.sin(n.animT * 4.4) * 0.08 : 0;
      const headSmooth = 1 - Math.exp(-8 * dt);
      if (n.rig.neckPivot) {
        n.rig.neckPivot.rotation.y = lerp(n.rig.neckPivot.rotation.y, headY * 0.38, headSmooth);
        n.rig.neckPivot.rotation.x = lerp(n.rig.neckPivot.rotation.x, headX * 0.35, headSmooth);
        n.rig.head.rotation.y = lerp(n.rig.head.rotation.y, headY * 0.62, headSmooth);
        n.rig.head.rotation.x = lerp(n.rig.head.rotation.x, headX * 0.65, headSmooth);
      } else {
        n.rig.head.rotation.y = lerp(n.rig.head.rotation.y, headY, headSmooth);
        n.rig.head.rotation.x = lerp(n.rig.head.rotation.x, headX, headSmooth);
      }
    }
    updateCharacterBlink(n.rig, dt);

    // Live GPU cloth ripples & multi-segment spring physics for every walking villager's Hanbok, hair & ribbons!
    updateRigClothAndSprings(n.rig, dt, {
      speed: speedNorm,
      swirl: Math.max(-0.9, Math.min(0.9, -fDiff * 0.65)),
      impulse: isTalking ? 0.16 : 0,
      stridePhase: n.stridePhase,
      time: n.animT
    });

    // Periodic ambient overhead speech bubble when near player
    if (n.speechShowTimer > 0) {
      n.speechShowTimer -= dt;
      if (n.speechShowTimer <= 0) n.speech = '';
    } else {
      n.speechTimer -= dt;
      if (n.speechTimer <= 0) {
        n.speechTimer = 11 + Math.random() * 14;
        if (distP < 17) {
          const pool = state.prologueStep < 7 ? PROLOGUE_CHATTER[n.id] || n.chatter.day : n.chatter[phase] || n.chatter.day;
          n.speech = pool[Math.floor(Math.random() * pool.length)];
          n.speechShowTimer = 4.5;
        }
      }
    }

    n.y = getTerrainHeight(n.x, n.z);
    n.rig.root.position.set(n.x, n.y, n.z);
    n.rig.root.rotation.y = n.facing;
  }
}
