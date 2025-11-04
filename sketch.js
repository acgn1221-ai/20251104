// Clean, single-copy sketch.js implementing responsive layout and shuffled options
let table;
let questions = [];
let current = 0;
let score = 0;
let state = 'quiz'; // 'quiz' | 'result'
let selected = null;
let optionRects = [];
let clickEffect = [];

let layoutMode = 'single';
let confetti = [];
let stars = [];
let shootingStars = []; // for background shooting stars
let resultMode = '';
// color palettes (hex)
const bgTop = '#bde0fe';
const bgBottom = '#a2d2ff';
const shootingStarHex = '#ffb703';
const ribbonColors = ['#ffafcc', '#ffc8dd', '#cdb4db'];

function preload() {
  table = loadTable('questions.csv', 'csv', 'header');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont('Segoe UI');
  parseTable();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function parseTable() {
  questions = [];
  for (let r = 0; r < table.getRowCount(); r++) {
    let row = table.getRow(r);
    questions.push({
      question: row.get('question'),
      options: [row.get('optionA'), row.get('optionB'), row.get('optionC'), row.get('optionD')],
      answer: row.get('answer'),
      shuffledOptions: []
    });
  }
  // limit to at most 5 questions as requested
  if (questions.length > 5) questions = questions.slice(0,5);
  if (questions.length > 0) prepareQuestion(0);
}

function draw() {
  // background gradient from bgTop to bgBottom
  drawBackgroundGradient();
  // update and draw shooting stars behind everything
  updateShootingStars();
  drawShootingStars();
  if (state === 'quiz') drawQuiz();
  else if (state === 'result') drawResult();
  drawCursor();
  runClickEffects();
}

function drawBackgroundGradient() {
  // vertical gradient
  noFill();
  for (let y = 0; y <= height; y++) {
    let t = y / height;
    let c = lerpColor(color(bgTop), color(bgBottom), t);
    stroke(c);
    line(0, y, width, y);
  }
}

function drawQuiz() {
  if (current >= questions.length) { state = 'result'; return; }
  let q = questions[current];
  // also draw a subtle overlay or vignette if desired (kept minimal)
  layoutMode = (width > 900) ? 'two' : 'single';
  let base = constrain(min(width, height) / 30, 14, 36);

  let margin = 60;
  let qy = margin;
  fill(255); noStroke(); textSize(base + 8); textAlign(LEFT, TOP);
  text(q.question, margin, qy, width - margin * 2);

  optionRects = [];
  // option font size set to 18px as requested
  textSize(18);
  let oy = qy + 100;
  let h = constrain(base * 2.6, 48, 90);
  if (!q.shuffledOptions || q.shuffledOptions.length === 0) prepareQuestion(current);

  let cols = (layoutMode === 'two') ? 2 : 1;
  let ow = (width - margin * 2 - (cols - 1) * 30) / cols;
  for (let i = 0; i < q.shuffledOptions.length; i++) {
    let col = i % cols;
    let rowIdx = floor(i / cols);
    let ox = margin + col * (ow + 30);
    let oy_i = oy + rowIdx * (h + 20);
    randomSeed((current + 1) * 1000 + i * 37);
    ox += random(-12, 12);
    oy_i += random(-6, 6);
    let hovered = mouseX > ox && mouseX < ox + ow && mouseY > oy_i && mouseY < oy_i + h;
    stroke(200); strokeWeight(1);
    // reveal logic: if this question has been answered (q.revealed === true), show correct/incorrect colors
    let reveal = q.revealed === true;
    let opt = q.shuffledOptions[i];
    let isCorrect = (opt.letter === q.answer.trim());
    if (reveal) {
      if (isCorrect) { fill(40,200,120); stroke(200); }
      else if (q.selectedIndex === i) { fill(220,80,80); stroke(200); }
      else { fill(200); stroke(150); }
    } else {
      // if option is in temporary pressed state, show #caf0f8
      if (q.pressedIndex === i) { fill('#caf0f8'); stroke(100); }
      else if (hovered) { fill(70,130,180); stroke(255); } else { fill(255,250); }
    }
    rect(ox, oy_i, ow, h, 10);
    noStroke(); fill(reveal ? 255 : (hovered ? 255 : 20)); textAlign(LEFT, CENTER);
    text(opt.displayLabel + '. ' + opt.text, ox + 20, oy_i + h / 2);
    optionRects.push({x: ox, y: oy_i, w: ow, h: h, index: i});
  }

  let btnW = 160, btnH = 48;
  let bx = (layoutMode === 'single') ? (width - btnW) / 2 : (width - margin - btnW);
  let by = height - margin - btnH;
  stroke(180); fill(selected !== null ? color(40,200,120) : color(100)); rect(bx, by, btnW, btnH, 8);
  noStroke(); fill(255); textAlign(CENTER, CENTER); textSize(18);
  text(selected === null ? '選擇一個選項' : '下一題', bx + btnW / 2, by + btnH / 2);
}

function mousePressed() {
  if (state === 'quiz') {
    for (let r of optionRects) {
      if (mouseX > r.x && mouseX < r.x + r.w && mouseY > r.y && mouseY < r.y + r.h) {
        selected = r.index; createClickEffect(mouseX, mouseY);
        // temporarily mark as pressed color, then after 250ms reveal and check
        let q = questions[current];
        q.pressedIndex = selected;
        // clear any existing reveal/pressed timers
        if (q._revealTimer) clearTimeout(q._revealTimer);
        q._revealTimer = setTimeout(() => {
          q.revealed = true;
          q.selectedIndex = selected;
          // scoring
          let chosen = q.shuffledOptions[selected];
          if (chosen && chosen.letter === q.answer.trim()) score++;
          q.pressedIndex = -1;
        }, 250);
      }
    }
    // next button area (right-bottom)
    let margin = 60; let btnW = 160, btnH = 48;
    let bx = width - margin - btnW; let by = height - margin - btnH;
    if (mouseX > bx && mouseX < bx + btnW && mouseY > by && mouseY < by + btnH) {
      // advance: only move to next question (reset reveal) when pressing next
      if (questions[current] && questions[current].revealed) {
        current++;
        if (current < questions.length) {
          prepareQuestion(current);
        } else {
          state = 'result';
        }
        selected = null;
        createClickEffect(mouseX, mouseY);
      }
    }
  } else if (state === 'result') { resetQuiz(); createClickEffect(mouseX, mouseY); }
}

function checkAnswer() { let q = questions[current]; if (!q || !q.shuffledOptions) return; let chosen = q.shuffledOptions[selected]; if (!chosen) return; if (chosen.letter === q.answer.trim()) score++; }

function resetQuiz() { current = 0; score = 0; state = 'quiz'; selected = null; confetti = []; stars = []; if (questions.length > 0) prepareQuestion(0); }

function shuffleArray(arr) { for (let i = arr.length - 1; i > 0; i--) { let j = floor(random(i + 1)); let tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; } }

function prepareQuestion(idx) {
  let q = questions[idx];
  let opts = [];
  for (let i = 0; i < q.options.length; i++) opts.push({text: q.options[i], letter: String.fromCharCode(65 + i)});
  randomSeed((idx + 1) * 7919);
  shuffleArray(opts);
  for (let i = 0; i < opts.length; i++) opts[i].displayLabel = String.fromCharCode(65 + i);
  q.shuffledOptions = opts; selected = null;
  // reset reveal state for this question
  q.revealed = false;
  q.selectedIndex = -1;
}

// shooting stars background
function updateShootingStars() {
  // spawn rate and max depend on resultMode (higher for better results)
  let baseProb = 0.02;
  let maxStars = 8;
  if (resultMode === 'perfect') { baseProb = 0.08; maxStars = 40; }
  else if (resultMode === 'great') { baseProb = 0.05; maxStars = 20; }
  else if (resultMode === 'ok') { baseProb = 0.03; maxStars = 12; }
  else if (resultMode === 'poor') { baseProb = 0.01; maxStars = 6; }

  if (random() < baseProb && shootingStars.length < maxStars) {
    shootingStars.push({x: random(width * 0.2, width), y: random(0, height * 0.3), vx: random(-10, -4), vy: random(2, 6), life: 0, maxLife: random(30, 90)});
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    let s = shootingStars[i];
    s.x += s.vx; s.y += s.vy; s.life++;
    if (s.life > s.maxLife) shootingStars.splice(i, 1);
  }
}

function drawShootingStars() {
  noStroke();
  let sc = color(shootingStarHex);
  for (let s of shootingStars) {
    let t = s.life / s.maxLife;
    let alpha = 255 * (1 - t);
    push();
    translate(s.x, s.y);
    rotate(atan2(s.vy, s.vx));
    fill(red(sc), green(sc), blue(sc), alpha);
    // draw head
    rect(0, 0, 2 + (1 - t) * 6, 2 + (1 - t) * 2);
    pop();
    // tail
    stroke(red(sc), green(sc), blue(sc), alpha * 0.6);
    strokeWeight(1);
    line(s.x - s.vx * 2, s.y - s.vy * 2, s.x, s.y);
  }
  noStroke();
}

function drawResult() { 
  // keep gradient background visible; draw result text on top
  textAlign(CENTER, CENTER);
  fill(0); // black text as requested
  textSize(24); // result font size 24px
  text('測驗結束', width/2, 120);
  text(`得分: ${score} / ${questions.length}`, width/2, 160);
  // choose message by number-correct buckets and set resultMode
  let msg = '';
  if (score <= 1) {
    msg = '別灰心，下一次會更好！我們一起加油吧。';
    resultMode = 'poor';
    drawWaves();
  } else if (score <= 3) {
    msg = '做得不錯，繼續保持努力！';
    resultMode = 'ok';
    drawStars();
  } else if (score === 4) {
    msg = '好厲害！接近完美，再接再厲！';
    resultMode = 'great';
    drawConfetti();
  } else if (score >= 5) {
    msg = '太棒了！你全對了！🎉🎉';
    resultMode = 'perfect';
    drawConfetti();
  }
  textSize(20); fill(0); text(msg, width/2, 200);
  textSize(16); fill(0); text('點擊任意處重新開始', width/2, height - 80);
}

function drawConfetti() {
  // confetti intensity depends on resultMode
  let maxConf = 180;
  if (resultMode === 'poor') maxConf = 80;
  else if (resultMode === 'ok') maxConf = 140;
  else if (resultMode === 'great') maxConf = 260;
  else if (resultMode === 'perfect') maxConf = 420;

  if (confetti.length < maxConf) {
    let spawn = (resultMode === 'perfect') ? 12 : (resultMode === 'great' ? 8 : (resultMode === 'ok' ? 5 : 3));
    for (let i = 0; i < spawn; i++) {
      let cHex = random(ribbonColors);
      confetti.push({x: random(width), y: -10, vy: random(1,4), c: color(cHex), r: random(4,14), angle: random(TAU)});
    }
  }
  for (let p of confetti) {
    fill(p.c); noStroke(); push(); translate(p.x,p.y); rotate(p.angle); rect(0,0,p.r,p.r*0.6); pop();
    let speedMul = (resultMode === 'perfect') ? 2 : (resultMode === 'great' ? 1.4 : (resultMode === 'ok' ? 1 : 0.8));
    p.y += p.vy * speedMul;
    p.angle += 0.05 * speedMul;
  }
}

function drawStars() {
  let desired = 80;
  if (resultMode === 'poor') desired = 40;
  else if (resultMode === 'ok') desired = 100;
  else if (resultMode === 'great') desired = 160;
  else if (resultMode === 'perfect') desired = 240;

  if (stars.length < desired) {
    let add = min(6, desired - stars.length);
    for (let i = 0; i < add; i++) stars.push({x: random(width), y: random(height/2, height), size: random(2,6), vy: random(-0.5,-1.5)});
  }
  for (let s of stars) {
    fill(255,240,120,200); noStroke(); ellipse(s.x,s.y,s.size);
    let speedMul = (resultMode === 'perfect') ? 1.4 : (resultMode === 'great' ? 1.2 : (resultMode === 'ok' ? 1 : 0.8));
    s.y += s.vy * speedMul;
    if (s.y < -10) s.y = height + 10;
  }
}

function drawWaves() {
  noStroke();
  let baseAmp = 40;
  if (resultMode === 'poor') baseAmp = 60;
  else if (resultMode === 'ok') baseAmp = 40;
  else if (resultMode === 'great') baseAmp = 28;
  else if (resultMode === 'perfect') baseAmp = 18;
  for (let i = 0; i < 4; i++) {
    fill(50,80,160,120 - i * 20);
    beginShape();
    for (let x = 0; x <= width; x += 20) {
      let y = height/2 + 120 + sin((x * 0.01) + frameCount * 0.02 + i) * (baseAmp - i * 6);
      vertex(x, y);
    }
    vertex(width, height);
    vertex(0, height);
    endShape(CLOSE);
  }
}

function drawCursor() { push(); noStroke(); fill(255,150); ellipse(mouseX, mouseY, 14); fill(255); ellipse(mouseX, mouseY, 6); pop(); }

function createClickEffect(x,y) { clickEffect.push({x,y,r:0,alpha:180}); }

function runClickEffects() { for (let i = clickEffect.length - 1; i >= 0; i--) { let e = clickEffect[i]; stroke(255, e.alpha); noFill(); strokeWeight(2); ellipse(e.x, e.y, e.r); e.r += 8; e.alpha -= 12; if (e.alpha <= 0) clickEffect.splice(i,1); } }
