(() => {
  const selectors = [
    '[data-testid*="ad-slot" i]',
    '[data-testid*="advert" i]',
    '[data-testid*="sponsor" i]',
    '[aria-label*="advertisement" i]'
  ];

  for (const selector of selectors) {
    spacetify.observe(selector, (element) => {
      element.style.setProperty("display", "none", "important");
    });
  }

  spacetify.log.info("Ad Cleaner loaded.");
})();
