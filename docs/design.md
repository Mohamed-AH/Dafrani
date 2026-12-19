# Design: «حبر وحُمرة» (ink and rubric)

The reference site is light, rounded and calm. This one takes its look from two things that belong to the Sheikh's
place and work: Arabic manuscripts, where the text is in black ink and headings and markers are in red (*al-ḥumra*,
the rubric), and the zigzag bands painted on the traditional huts of Tihama and Jazan.

- **Theme:** dark first. Ink-teal page `#0b1a1c`, deeper night bands `#071315`, paper-coloured text `#efe6d2`.
  The light theme (paper `#f1e8d4` with ink bands) is there for whoever picks it; the toggle remembers the choice.
- **Accents:** vermilion rubric `#e4572e` for what to press and where you are; saffron `#e8b04a` for numbers, dates and
  the zigzag. Nothing else is coloured.
- **Type:** Katibeh (a calligraphic display face) for the Sheikh's name and section headings; Scheherazade New
  (a naskh made for long reading) for titles and text; Changa for the interface and numbers. All three are OFL and served
  from `site/fonts/`.
- **Shapes:** square-cut corners (3px), diamonds as markers (the section heading's dot, the play button, the middle
  button of the phone bar), double-ruled frames on series covers like a manuscript's border.
- **Backgrounds:** a faint lattice under the bands; the zigzag band under the header, the page bands and above the footer.
- **Home page:** laid out like a manuscript page: a rubric kicker, the name in large Katibeh with «حفظه الله» in red, the
  figures in a margin column, the latest recording as a red strip, then «الفهرس», a numbered table of contents of the
  sections with dotted leaders to their counts.
- **Motion:** one load sequence: the name settles in from a blur like ink, the zigzag and kicker draw in, the rest rises
  in order. Nothing moves for visitors who ask for reduced motion.
- **Mark:** a Tihama hut with its zigzag band and a red diamond above it (`STAR` in `site/js/core.js`; icons and the link
  preview image come from `tools/make_icons.py` and `tools/make_og.py`).
- **Schedule (/schedule/):** a copyist's timetable. On wide screens the days run down the margin in Katibeh and the
  prayers across the top (بعد العصر، بعد المغرب، بعد العشاء, each with a small sun-and-horizon mark), the books in
  red-numbered naskh lines; on phones each day is a card under a sticky strip of the seven days. While lessons are
  suspended a rubric seal «معلّقة» is pressed onto the notice. Today has a rubric bar; while lessons run, the next sitting
  gets a saffron frame and the panel «اليوم» says how long until it. Adhan times are worked out on the device for each
  mosque (`site/js/prayer.js`, Umm al-Qura), so the page never goes stale between deploys.
