// Source reading feature: fetches lecture markdown files and renders them
// in a clean, slide-by-slide formatted view.
//
// The raw markdown uses \x0B (vertical tab) as a line separator within a
// slide's content, and \t as indentation for wrapped bullet continuations.

const Sources = {
  async fetchSlides(file) {
    const res = await fetch(`slide-files/${file}`);
    const text = await res.text();
    return this.parseSlides(text);
  },

  parseSlides(rawText) {
    const chunks = rawText.split(/\n-{3,}\n/);
    const slides = [];
    chunks.forEach(chunk => {
      const match = chunk.match(/##\s*Slide\s*(\d+)/i);
      if (!match) return;
      const slideNum = parseInt(match[1], 10);
      const content = chunk.slice(match.index + match[0].length);
      const lines = content
        .split(/\x0B+/)
        .map(l => l.replace(/^[\t ]+/, '').replace(/\t+/g, ' ').trim())
        .filter(Boolean);
      slides.push({ number: slideNum, lines });
    });
    slides.sort((a, b) => a.number - b.number);
    return slides;
  },

  renderSlides(slides) {
    const container = document.createElement('div');

    slides.forEach(slide => {
      const card = document.createElement('div');
      card.className = 'slide-card';

      const badge = document.createElement('span');
      badge.className = 'slide-badge';
      badge.textContent = `Slide ${slide.number}`;
      card.appendChild(badge);

      let bulletList = null;
      slide.lines.forEach(line => {
        const isBullet = /^[-•]\s*/.test(line);
        const cleanLine = line.replace(/^[-•]\s*/, '');
        if (isBullet) {
          if (!bulletList) {
            bulletList = document.createElement('ul');
            bulletList.className = 'slide-bullets';
            card.appendChild(bulletList);
          }
          const li = document.createElement('li');
          li.textContent = cleanLine;
          bulletList.appendChild(li);
        } else {
          bulletList = null;
          const p = document.createElement('p');
          p.className = 'slide-line';
          p.textContent = cleanLine;
          card.appendChild(p);
        }
      });

      container.appendChild(card);
    });

    return container;
  }
};
