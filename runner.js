// Runner sprites (team v2.6.1 art): one sheet per outfit, four character columns, five frames each.
// Every pose keeps the same ground anchor and pixel density, including the crouch and full slide.
window.BlueRunner = (() => {
  const width = 176, height = 148, baseline = 141, standingPixels = 124;
  const portraitWidths = [147, 139, 138, 136];
  const portraits = new Image();
  portraits.src = 'assets/crew-portraits.png';
  const columns = new Map(NeonCore.CHARACTERS.map((character, i) => [character.id, i]));
  const wardrobe = new Map(NeonCore.SKINS.map(suit => {
    const sheet = new Image();
    sheet.src = 'assets/crew-' + suit.id + '.webp';
    return [suit.id, sheet];
  }));
  const frames = { contact: 0, passing: 1, opposite: 2, crouch: 3, slide: 4 };
  const ready = suitId => Boolean(wardrobe.get(suitId)?.naturalWidth);

  // Running cycle from a 0-1 phase: contact, passing, opposite, passing.
  const frameAt = phase => [frames.contact, frames.passing, frames.opposite, frames.passing][Math.floor(((phase % 1) + 1) % 1 * 4) % 4];

  // Our run keeps its stride as an angle (legPhase); one full turn is one running cycle.
  function frameFor(run) {
    if (run.slidePose >= .72) return frames.slide;
    if (run.slidePose >= .16) return frames.crouch;
    if (!run.player.grounded) return frames.passing;
    if (run.velocity < 12 || !['running', 'paused', 'doorMiss'].includes(run.state)) return frames.contact;
    return frameAt((run.legPhase || 0) / (Math.PI * 2));
  }

  function draw(g, characterId, suitId, frame, x, y, scale, facing = 1) {
    const sheet = wardrobe.get(suitId);
    if (!sheet?.naturalWidth || !columns.has(characterId)) return false;
    g.save();
    g.translate(x, y);
    g.scale(facing, 1);
    g.imageSmoothingEnabled = false;
    g.drawImage(sheet, columns.get(characterId) * width, frame * height, width, height,
      -width * scale / 2, -baseline * scale, width * scale, height * scale);
    g.restore();
    return true;
  }

  function card(canvas, characterId, suitId) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.height / (standingPixels + 14), canvas.width / width);
    draw(g, characterId, suitId, frames.contact, canvas.width / 2, canvas.height * .975, scale);
  }

  function portrait(canvas, characterId) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (!portraits.naturalWidth) return;
    const column = columns.get(characterId), w = portraitWidths[column], h = 154;
    const scale = Math.min(canvas.width / w, canvas.height / h);
    g.imageSmoothingEnabled = true;
    g.drawImage(portraits, column * 147, 0, w, h,
      (canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2, w * scale, h * scale);
  }

  return { sheets: [...wardrobe.values()], portraits, standingPixels, frames, ready, frameAt, frameFor, draw, card, portrait };
})();
