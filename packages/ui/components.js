/* @ds-bundle: {"format":4,"namespace":"Highmuzik","components":[{"name":"Button"},{"name":"Tabs"},{"name":"Header"},{"name":"Logo"},{"name":"Breadcrumbs"},{"name":"Tag"},{"name":"PlayerButton"},{"name":"IconButton"},{"name":"Player"},{"name":"ProductInfo"},{"name":"ProductCard"},{"name":"BagItem"},{"name":"OrderItem"},{"name":"OrderRow"},{"name":"BagSummary"},{"name":"RelatedProducts"},{"name":"ProductReturnCard"},{"name":"Gallery"},{"name":"Input"},{"name":"DropZone"},{"name":"FileList"},{"name":"FileItem"},{"name":"Alert"},{"name":"Divider"},{"name":"ActionPanel"},{"name":"ListingLine"},{"name":"Checkbox"},{"name":"Dialog"},{"name":"EntityField"},{"name":"Radio"},{"name":"Filter"},{"name":"FiltersLayer"},{"name":"PlpHeader"},{"name":"MenuItem"},{"name":"MenuGroup"},{"name":"MenuLayer"},{"name":"Footer"},{"name":"FooterLinks"},{"name":"FooterNewsletter"},{"name":"TradeNote"},{"name":"DiscogsCard"},{"name":"Step"},{"name":"ReleaseOption"},{"name":"ReleaseList"},{"name":"ChosenRelease"},{"name":"DiscogsLink"},{"name":"FormSectionHead"},{"name":"Marker"},{"name":"PriceFields"},{"name":"ListingStatus"},{"name":"SectionHead"},{"name":"GenreLinks"},{"name":"HomeIntro"},{"name":"HomeNewsletter"},{"name":"ListenCard"},{"name":"CookieBanner"},{"name":"ProductTile"},{"name":"Price"},{"name":"Badge"},{"name":"ViewToggle"},{"name":"NewsletterDialog"}]} */
/* packages/ui/components.js — the ONE implementation of the HIGHMUZIK components.
   Plain React.createElement (no JSX, no build step). Works as a CommonJS module (Node / SSR)
   and as a classic script (window.Highmuzik) for the design-system artifact.
   Every visual value is a token from tokens.css or a dimension that is hardcoded in Figma. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('react'));
  else root.Highmuzik = factory(root.React);
})(typeof self !== 'undefined' ? self : this, function (React) {
  'use strict';
  var h = React.createElement;

  function omit(props, keys) {
    var rest = {};
    for (var k in props) if (keys.indexOf(k) === -1) rest[k] = props[k];
    return rest;
  }
  function cx() {
    return Array.prototype.filter.call(arguments, Boolean).join(' ');
  }

  /* Icons (Figma page `icons`): drawn with 1px strokes, as in Figma, and `vector-effect: non-scaling-stroke`, so a
     line stays 1px at any icon size (Gio 2026-11-12). Inside-aligned strokes = a 2px stroke clipped to the shape.
     Solid shapes (play triangle, radio dot) are fills. Markup is static and trusted (generated from Figma). */
  function strokeIcon(w, hh, markup) {
    return h('svg', { viewBox: '0 0 ' + w + ' ' + hh, fill: 'none', dangerouslySetInnerHTML: { __html: markup } });
  }

  /* ── Icons ──────────────────────────────────────────────────────────────
     One entry per Figma component on page `icons`, keyed by its name without `icon/` (decision 0080).
     Drawn as Figma draws them (decision 0066): 1px non-scaling strokes, inside strokes = 2px clipped.
     To update an icon after it changes in Figma, replace its entry here; every component follows. */
  var ICONS = {
    'icon-image': [24, 24, '<rect x="3" y="4" width="18" height="16" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M3 17L9 11L14 16L17 13L21 17" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 8.5A1 1 0 1 0 18 8.5A1 1 0 1 0 16 8.5Z" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-waveform': [24, 24, '<path d="M4 9V15" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path d="M8 6V18" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path d="M12 3V21" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path d="M16 7V17" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path d="M20 10V14" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/>'],
    // Gio's arrows (Figma icons page, 2026-12-28): a straight shaft and a 90° head, miter join; used by the trade offer
    // column heads (0339)
    'icon-arrow-up': [24, 24, '<path d="M12 1V24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M0.516 12.516L12 1.031L23.484 12.516" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="miter"/>'],
    'icon-arrow-down': [24, 24, '<path d="M12 23V0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M23.484 11.484L12 22.969L0.516 11.484" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="miter"/>'],
    'icon-bars-three': [24, 24, '<path d="M0 8H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M0 12H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M0 16H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-check-circle': [24, 24, '<defs><clipPath id="hm-icon-check-circle-clip"><path d="M0 12A12 12 0 1 0 24 12A12 12 0 1 0 0 12Z"/></clipPath></defs><path d="M0 12A12 12 0 1 0 24 12A12 12 0 1 0 0 12Z" clip-path="url(#hm-icon-check-circle-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/><path transform="translate(4 5.875)" d="M 0 6.857 L 5.1 12 L 17 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="square"/>'],
    // ViewToggle (0126): Gio's drawings 2026-12-27 (Figma icons page). Inside strokes = 2px masked (not clipped) and
    // crispEdges: at 14 / 20 px the squares sit on fractional pixels and an anti-aliased clip filled the ~1 px gaps grey;
    // snapped edges keep the gaps as Figma draws them. Mask ids are made unique per render in icon()
    'icon-view-grid': [24, 24, '<defs><mask id="hm-icon-view-grid-mask-0" maskUnits="userSpaceOnUse"><path d="M1 1H11V11H1Z" style="fill:#fff" shape-rendering="crispEdges"/></mask></defs><path d="M1 1H11V11H1Z" mask="url(#hm-icon-view-grid-mask-0)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><defs><mask id="hm-icon-view-grid-mask-1" maskUnits="userSpaceOnUse"><path d="M13 1H23V11H13Z" style="fill:#fff" shape-rendering="crispEdges"/></mask></defs><path d="M13 1H23V11H13Z" mask="url(#hm-icon-view-grid-mask-1)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><defs><mask id="hm-icon-view-grid-mask-2" maskUnits="userSpaceOnUse"><path d="M1 13H11V23H1Z" style="fill:#fff" shape-rendering="crispEdges"/></mask></defs><path d="M1 13H11V23H1Z" mask="url(#hm-icon-view-grid-mask-2)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><defs><mask id="hm-icon-view-grid-mask-3" maskUnits="userSpaceOnUse"><path d="M13 13H23V23H13Z" style="fill:#fff" shape-rendering="crispEdges"/></mask></defs><path d="M13 13H23V23H13Z" mask="url(#hm-icon-view-grid-mask-3)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/>'],
    'icon-view-list': [24, 24, '<defs><mask id="hm-icon-view-list-mask-0" maskUnits="userSpaceOnUse"><path d="M1 1H11V11H1Z" style="fill:#fff" shape-rendering="crispEdges"/></mask></defs><path d="M1 1H11V11H1Z" mask="url(#hm-icon-view-list-mask-0)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><defs><mask id="hm-icon-view-list-mask-1" maskUnits="userSpaceOnUse"><path d="M1 13H11V23H1Z" style="fill:#fff" shape-rendering="crispEdges"/></mask></defs><path d="M1 13H11V23H1Z" mask="url(#hm-icon-view-list-mask-1)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><path d="M13 1.5H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><path d="M13 5.5H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><path d="M13 13.5H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/><path d="M13 17.5H24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/>'],   // Gio's redraw 2026-12-27: thumbs 1px inside, lines from the thumb edge
    'icon-warning-circle': [24, 24, '<path d="M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12Z" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M12 12.75V7.5" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path d="M10.875 16.125A1.125 1.125 0 1 0 13.125 16.125A1.125 1.125 0 1 0 10.875 16.125Z" fill="currentColor"/>'],
    'icon-chevron-down-large-thin': [24, 24, '<path transform="matrix(0 -1 1 0 2 17.5)" d="M 10 0 L 0 10 L 10 20" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-chevron-down-small-thin': [24, 24, '<path transform="matrix(0 -1 1 0 6 15.5)" d="M 6 0 L 0 6 L 6 12" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-chevron-up-small-thin': [24, 24, '<path d="M 6 15 L 12 9 L 18 15" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-chevron-left-small-thin': [24, 24, '<path transform="translate(9 6)" d="M 6 0 L 0 6 L 6 12" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-chevron-right-small-thin': [24, 24, '<path transform="translate(9 6)" d="M 0 0 L 6 6 L 0 12" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-clock-counter-clockwise': [24, 24, '<path transform="translate(11.889 6.875)" d="M 0 0 L 0 5.121 L 5.121 5.121" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path transform="translate(3.555 16.326)" d="M 0.622 4.948 L 0 0 L 4.858 1.354" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/><path transform="translate(2.5 2.612)" d="M 1.056 13.714 C 2.113 15.752 3.881 17.331 6.024 18.154 C 8.167 18.976 10.537 18.985 12.687 18.179 C 14.836 17.372 16.615 15.806 17.688 13.777 C 18.761 11.747 19.053 9.395 18.509 7.164 C 17.966 4.934 16.623 2.98 14.737 1.673 C 12.85 0.365 10.55 -0.207 8.27 0.067 C 5.991 0.34 3.891 1.439 2.367 3.156 C 0.843 4.873 0.001 7.089 0 9.384" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/>'],
    'icon-envelope': [24, 24, '<path transform="translate(1 0.875)" d="M 22 0 L 11 13 L 0 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><defs><clipPath id="hm-icon-envelope-clip"><path transform="translate(0 0)" d="M0 0H24V24H0Z"/></clipPath></defs><path transform="translate(0 0)" d="M0 0H24V24H0Z" clip-path="url(#hm-icon-envelope-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>'],
    'icon-magnifying-glass': [24, 24, '<path transform="translate(17.256 17.25)" d="M 6 6 L 0 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="square" stroke-linejoin="round"/><defs><clipPath id="hm-icon-search-clip"><path d="M0 10A10 10 0 1 0 20 10A10 10 0 1 0 0 10Z"/></clipPath></defs><path d="M0 10A10 10 0 1 0 20 10A10 10 0 1 0 0 10Z" clip-path="url(#hm-icon-search-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>'],
    'icon-pause': [24, 24, '<path d="M8.5 0V24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path d="M15.5 0V24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-play': [24, 24, '<path d="M 0 24 L 24 12 L 0 0 Z" fill="currentColor"/>'],
    'icon-plus-small-thin': [24, 24, '<path d="M12 7V17" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 12H7" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-radio-dot': [18, 18, '<defs><clipPath id="hm-icon-radio-dot-clip"><path transform="translate(0 0)" d="M0 9A9 9 0 1 0 18 9A9 9 0 1 0 0 9Z"/></clipPath></defs><path transform="translate(0 0)" d="M0 9A9 9 0 1 0 18 9A9 9 0 1 0 0 9Z" clip-path="url(#hm-icon-radio-dot-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M3 9A6 6 0 1 0 15 9A6 6 0 1 0 3 9Z" fill="currentColor"/>'],
    'icon-radio-empty': [18, 18, '<defs><clipPath id="hm-icon-radio-empty-clip"><path transform="translate(0 0)" d="M0 9A9 9 0 1 0 18 9A9 9 0 1 0 0 9Z"/></clipPath></defs><path transform="translate(0 0)" d="M0 9A9 9 0 1 0 18 9A9 9 0 1 0 0 9Z" clip-path="url(#hm-icon-radio-empty-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>'],
    // TEMPORARY (decision 0273): drawn in code until Gio draws `icon-shuffle` in Figma; replace this entry with the Figma geometry
    'icon-shuffle': [24, 24, '<path d="M2 7H6C11 7 13 17 18 17H22" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 17H6C11 17 13 7 18 7H22" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 4L22 7L19 10" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 14L22 17L19 20" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>'],
    'icon-skip-back': [24, 24, '<defs><clipPath id="hm-icon-prev-clip"><path transform="translate(0 0)" d="M 24 24 L 0 12 L 24 0 Z"/></clipPath></defs><path transform="translate(0 0)" d="M 24 24 L 0 12 L 24 0 Z" clip-path="url(#hm-icon-prev-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M0.5 0V24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-skip-forward': [24, 24, '<defs><clipPath id="hm-icon-next-clip"><path transform="translate(0 0)" d="M 0 24 L 24 12 L 0 0 Z"/></clipPath></defs><path transform="translate(0 0)" d="M 0 24 L 24 12 L 0 0 Z" clip-path="url(#hm-icon-next-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M23.5 0V24" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-square': [24, 24, '<defs><clipPath id="hm-icon-square-clip"><path d="M0 0H24V24H0Z"/></clipPath></defs><path d="M0 0H24V24H0Z" clip-path="url(#hm-icon-square-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>'],
    'icon-square-minus': [24, 24, '<defs><clipPath id="hm-icon-square-minus-clip"><path d="M0 0H24V24H0Z"/></clipPath></defs><path d="M0 0H24V24H0Z" clip-path="url(#hm-icon-square-minus-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M5 12H19" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-square-tick': [24, 24, '<defs><clipPath id="hm-icon-square-tick-clip"><path d="M0 0H24V24H0Z"/></clipPath></defs><path d="M0 0H24V24H0Z" clip-path="url(#hm-icon-square-tick-clip)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/><path transform="translate(4 4)" d="M 0 9.032 L 4.889 14 L 16 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-tick-large-thin': [24, 24, '<path transform="translate(3 5)" d="M 0 8.667 L 4.5 13 L 18 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round"/>'],
    'icon-x': [24, 24, '<path transform="matrix(0.707 0.707 -0.707 0.707 0.023 0.977)" d="M0 0L32.52 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/><path transform="matrix(-0.707 0.707 -0.707 -0.707 23.014 0.023)" d="M0 0L32.52 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>'],
    'icon-x-thin': [24, 24, '<path transform="matrix(0.707 -0.707 0.707 0.707 5.429 5.429)" d="M 0 0 L 0 20" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path transform="matrix(0.707 -0.707 0.707 0.707 5.429 19.571)" d="M 20 0 L 0 0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>']
  };
  // a mask, unlike a clipPath, does not render when the element holding it is display:none (the hidden one of two
  // responsive copies), and duplicate ids resolve to the first copy: icons with a mask get ids unique to each render
  var maskSeq = 0;
  function icon(name) {
    var d = ICONS[name];
    var markup = d[2];
    if (markup.indexOf('<mask') !== -1) { var n = ++maskSeq; markup = markup.replace(/(id="|url\(#)(hm-icon-[a-z0-9-]+-mask-\d+)/g, '$1$2-' + n); }
    return strokeIcon(d[0], d[1], markup);
  }

  /* ── Button ─────────────────────────────────────────────────────────────
     Figma: `button` (page buttons → section button). Variants hierarchy × size; states via pseudo-classes. */
  function Button(props) {
    var hierarchy = props.hierarchy || 'primary';
    var size = props.size || 'medium';
    var disabled = !!props.disabled || props.state === 'disabled';
    var isLink = !!props.href;   // href → a link styled as a button (navigation, e.g. Player "View")
    var attrs = Object.assign(isLink ? {} : { type: props.type || 'button', disabled: disabled }, {
      className: cx('hm-button', props.className),
      'data-hierarchy': hierarchy,
      'data-size': size,
      // sizeMobile: another size below the breakpoint (the home shelf heads match the PLP's small buttons, Gio 2026-12-28)
      'data-size-mobile': props.sizeMobile || undefined
    }, omit(props, ['hierarchy', 'size', 'sizeMobile', 'disabled', 'leadingIcon', 'trailingIcon', 'children', 'state', 'className', 'type', 'suffix', 'prefix']));
    if (props.state && props.state !== 'default') attrs['data-state'] = props.state;
    // state="active" (Figma _button-states state=active, 2026-11-10): the button stands for the page you are on
    // (header Bag on /bag/). A real state, not doc-only: it stays a focusable link with aria-current="page", never
    // `disabled`, so keyboard and screen readers still reach it and hear "current page" (decision 0045).
    if (props.state === 'active') attrs['aria-current'] = props['aria-current'] || 'page';   // in-page anchors pass "true"
    // icon-only (no children): Figma hides the label container; aria-label is required by the consumer
    var hasLabel = props.children !== undefined && props.children !== null && props.children !== false;
    var typeOf = function (sz) { return (sz === 'small' || sz === 'extra-small') ? 'label-extra-small' : 'label-medium'; };   // Figma text style per size
    var typeClass = cx(typeOf(size), props.sizeMobile ? typeOf(props.sizeMobile) + '--mobile' : null);
    return h(isLink ? 'a' : 'button', attrs,
      props.leadingIcon ? h('span', { className: 'hm-button__icon', 'aria-hidden': 'true' }, props.leadingIcon) : null,
      // Figma `suffix` (label container gap 4, same text style): a count next to the label (0029)
      // Figma `prefix` (label container, gap 4, same text style): a word before the label, e.g. "(Reserved)" (0065)
      hasLabel ? h('span', { className: cx('hm-button__label', typeClass) },
        props.prefix !== undefined && props.prefix !== null && props.prefix !== false
          ? h('span', { className: 'hm-button__prefix' }, props.prefix) : null,
        props.children,
        props.suffix !== undefined && props.suffix !== null && props.suffix !== false
          ? h('span', { className: 'hm-button__suffix' }, props.suffix) : null) : null,
      props.trailingIcon ? h('span', { className: 'hm-button__icon', 'aria-hidden': 'true' }, props.trailingIcon) : null);
  }

  /* ── Pagination ─────────────────────────────────────────────────────────
     Figma: page `pagination` → `pagination` (device desktop | mobile × position first | middle | last), building blocks
     `_pagination page` (state default | hover | pressed | current) and `_pagination gap` (decisions 0179, 0293).
     A page number is its own round link, not a Button (Gio 2026-12-27); the current page = state current (a link with
     aria-current="page", never disabled, 0045). Previous / Next stay secondary Buttons, only when there is a page to go
     to (disabled = sold out in this system). `items` comes from packages/pagination (pagination.js → items): one list
     for both devices, each item tagged with the devices it shows on (components.css hides the others). The nav fills
     its column, every item hugs and the space between them is auto (Figma: space between). Mobile: arrows without
     label. The gap "…" is not interactive and hidden from screen readers. */
  function Pagination(props) {
    var href = props.href || function (n) { return '?page=' + n; };
    var devicesOf = function (it) { return it.devices && it.devices.length === 1 ? it.devices[0] : undefined; };
    var li = function (it, i, child) {
      return h('li', { key: i, className: 'hm-pagination__item', 'data-kind': it.kind, 'data-device': devicesOf(it),
        'aria-hidden': it.kind === 'gap' ? 'true' : undefined }, child);
    };
    return h('nav', Object.assign({ 'aria-label': 'Pages' }, omit(props, ['items', 'href', 'className']), {
      className: cx('hm-pagination', props.className) }),
      h('ul', { className: 'hm-pagination__list' }, (props.items || []).map(function (it, i) {
        if (it.kind === 'gap') return li(it, i, h('span', { className: 'hm-pagination__gap label-medium' }, '\u2026'));
        if (it.kind === 'previous' || it.kind === 'next') {
          var prev = it.kind === 'previous';
          return li(it, i, h(Button, { hierarchy: 'secondary', href: href(it.page), rel: prev ? 'prev' : 'next',
            'aria-label': prev ? 'Previous page' : 'Next page',
            leadingIcon: prev ? icon('icon-chevron-left-small-thin') : undefined,
            trailingIcon: prev ? undefined : icon('icon-chevron-right-small-thin') }, prev ? 'Previous' : 'Next'));
        }
        var current = it.kind === 'current';
        return li(it, i, h('a', { className: 'hm-pagination__page', href: href(it.page), 'aria-label': 'Page ' + it.page,
          'aria-current': current ? 'page' : undefined },
          h('span', { className: 'hm-pagination__number label-medium' }, String(it.page))));
      })));
  }

  /* ── Tabs / Tab ─────────────────────────────────────────────────────────
     Figma: `tab group` (slot of `tab`) and `tab` (states default/hover/pressed/active).
     Selection lives in Tabs (controlled). WAI-ARIA tabs pattern. */
  var TabsContext = React.createContext(null);

  function Tabs(props) {
    var listRef = React.useRef(null);
    function onKeyDown(e) {
      if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(e.key) === -1) return;
      var tabs = Array.prototype.slice.call(listRef.current.querySelectorAll('[role="tab"]'));
      var i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      var n = e.key === 'ArrowRight' ? (i + 1) % tabs.length
            : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
            : e.key === 'Home' ? 0 : tabs.length - 1;
      tabs[n].focus();
      var v = tabs[n].getAttribute('data-value');
      if (props.onValueChange && v !== null) props.onValueChange(v);
    }
    return h(TabsContext.Provider, { value: { value: props.value, onValueChange: props.onValueChange } },
      h(props.as || 'div', Object.assign({
        ref: listRef,
        role: props.as ? undefined : 'tablist',   // as="nav" → section navigation, no tablist semantics
        className: cx('hm-tabs', props.className),
        onKeyDown: props.as ? undefined : onKeyDown
      }, omit(props, ['value', 'onValueChange', 'children', 'className', 'as'])), props.children));
  }

  function Tab(props) {
    var ctx = React.useContext(TabsContext) || {};
    var selected = ctx.value !== undefined && ctx.value === props.value;
    // href → the tab is site navigation (a link, aria-current), not an in-page tab (role=tab, aria-selected)
    var tag = props.href ? 'a' : 'button';
    var attrs = Object.assign({
      className: cx('hm-tab', props.className),
      'data-value': props.value,
      onClick: function (e) {
        if (ctx.onValueChange) ctx.onValueChange(props.value);
        if (props.onClick) props.onClick(e);
      }
    }, omit(props, ['value', 'children', 'leadingIcon', 'trailingIcon', 'suffix', 'state', 'size', 'className', 'onClick']));
    // Figma `_tab-sizes` size=extra small (account nav, 2026-11-12): padding 4, gap 2, label/extra small (decision 0101)
    var xs = props.size === 'extra-small';
    if (xs) attrs['data-size'] = 'extra-small';
    if (tag === 'a') {
      if (selected) attrs['aria-current'] = 'page';
      attrs['data-selected'] = selected ? 'true' : 'false';
    } else {
      attrs.type = 'button';
      attrs.role = 'tab';
      attrs['aria-selected'] = selected ? 'true' : 'false';
      attrs.tabIndex = selected ? 0 : -1;
    }
    if (props.state && props.state !== 'default') attrs['data-state'] = props.state;
    return h(tag, attrs,
      props.leadingIcon ? h('span', { className: 'hm-tab__icon', 'aria-hidden': 'true' }, props.leadingIcon) : null,
      // Figma `_tab-sizes` label container: label + `suffix` (e.g. a count, "Artists 64"), gap 4, same text style
      h('span', { className: cx('hm-tab__label', xs ? 'label-extra-small' : 'label-medium') }, h('span', null, props.children),
        props.suffix !== undefined && props.suffix !== null && props.suffix !== false ? h('span', { className: 'hm-tab__suffix' }, props.suffix) : null),
      props.trailingIcon ? h('span', { className: 'hm-tab__icon', 'aria-hidden': 'true' }, props.trailingIcon) : null);
  }

  /* ── Logo ───────────────────────────────────────────────────────────────
     Figma: `logo` (page assets, Gio 2026-11-25, decision 0183): the HIGHMUZIK wordmark, one vector, 290 × 87.
     Fill = currentColor, so the colour comes from a token on the parent (header: text-strong). Decorative by default
     (aria-hidden): whoever places it names the link or heading it sits in (the Header uses the store name). */
  var LOGO_PATHS = '<path d="M 72.233 0 C 75.561 0 78.648 2.088 81.492 6.263 C 84.365 10.437 86.128 15.581 86.782 21.694 L 75.22 32.206 C 74.907 30.044 74.381 28.441 73.642 27.397 C 72.931 26.279 72.106 25.72 71.167 25.72 C 69.688 25.72 68.336 26.912 67.113 29.298 C 65.89 31.609 64.966 34.517 64.34 38.021 C 63.714 41.524 63.401 45.103 63.401 48.756 C 63.401 53.08 63.856 56.584 64.767 59.268 C 65.677 61.951 66.901 63.293 68.437 63.293 C 69.489 63.293 70.512 62.659 71.508 61.392 C 72.503 60.05 73.2 58.224 73.599 55.913 L 68.308 55.913 L 69.503 36.008 L 87.551 36.008 C 87.039 45.848 86.256 53.564 85.204 59.155 C 84.152 64.672 82.7 69.481 80.852 73.581 C 79.003 77.607 76.87 80.849 74.452 83.31 C 72.063 85.77 69.559 87 66.942 87 C 63.899 87 61.197 85.546 58.836 82.639 C 56.504 79.657 54.698 75.519 53.418 70.227 C 52.166 64.934 51.54 58.82 51.54 51.887 C 51.54 46.146 51.967 40.108 52.82 33.771 C 53.674 27.36 55.053 21.545 56.959 16.326 C 58.893 11.033 61.183 7.007 63.828 4.249 C 66.502 1.416 69.304 0 72.233 0 Z"/><path d="M 178.344 42.382 C 177.974 48.494 177.803 52.259 177.831 53.676 C 177.831 55.838 178.031 57.441 178.429 58.484 C 178.855 59.528 179.538 60.05 180.477 60.05 C 181.643 60.05 182.525 59.193 183.122 57.479 C 183.719 55.764 184.146 52.744 184.402 48.42 L 187.261 0.671 L 198.951 0.671 L 195.965 50.657 C 195.282 62.063 193.476 70.86 190.546 77.048 C 187.588 83.235 183.705 86.329 178.898 86.329 C 174.66 86.329 171.432 83.981 169.213 79.284 C 167.023 74.513 165.928 67.617 165.928 58.597 C 165.928 57.031 165.97 55.279 166.056 53.341 C 166.141 51.403 166.283 48.867 166.482 45.736 L 169.17 0.671 L 180.86 0.671 L 178.344 42.382 Z"/><path d="M 14.635 29.745 L 21.803 29.745 L 23.509 1.342 L 34.772 1.342 L 29.695 85.658 L 18.432 85.658 L 20.181 56.36 L 13.013 56.36 L 11.264 85.658 L 0 85.658 L 5.077 1.342 L 16.341 1.342 L 14.635 29.745 Z"/><path d="M 46.463 85.658 L 34.772 85.658 L 39.85 1.342 L 51.54 1.342 L 46.463 85.658 Z"/><path d="M 102.185 29.745 L 109.353 29.745 L 111.06 1.342 L 122.323 1.342 L 117.246 85.658 L 105.982 85.658 L 107.731 56.36 L 100.563 56.36 L 98.814 85.658 L 87.551 85.658 L 92.628 1.342 L 103.892 1.342 L 102.185 29.745 Z"/><path d="M 146.43 45.625 L 146.728 45.625 L 147.197 41.599 L 147.667 37.909 C 147.724 37.387 148.022 35.561 148.563 32.43 L 153.811 1.342 L 165.714 1.342 L 165.928 85.658 L 154.621 85.658 L 155.815 39.475 L 155.603 39.475 L 154.92 44.507 C 154.692 45.923 154.507 47.041 154.365 47.861 L 147.41 85.658 L 140.584 85.658 L 138.621 50.992 L 138.536 49.427 C 138.508 48.756 138.465 46.668 138.408 43.164 C 138.408 41.524 138.423 40.295 138.451 39.475 L 138.066 39.475 C 137.498 46.333 136.801 53.863 135.977 62.063 L 133.63 85.658 L 122.323 85.658 L 132.605 1.342 L 144.638 1.342 L 146.43 45.625 Z"/><path d="M 219.26 59.603 L 219.346 60.05 C 220.483 59.752 221.336 59.603 221.905 59.603 L 231.847 59.603 L 230.268 85.658 L 198.951 85.658 L 213.543 36.343 C 214.055 34.554 214.61 32.839 215.207 31.199 L 216.999 26.167 L 216.871 25.832 C 216.217 26.205 215.662 26.465 215.207 26.614 C 214.78 26.763 214.424 26.838 214.14 26.838 L 205.266 26.838 L 206.802 1.342 L 236.753 1.342 L 219.26 59.603 Z"/><path d="M 248.443 85.658 L 236.753 85.658 L 241.83 1.342 L 253.521 1.342 L 248.443 85.658 Z"/><path d="M 267.558 37.909 L 267.813 37.909 C 268.041 36.195 268.368 34.554 268.795 32.988 L 277.243 1.342 L 290 1.342 L 277.456 42.382 L 285.989 85.658 L 272.422 85.658 L 268.624 61.504 C 268.34 59.715 268.084 58.224 267.856 57.031 C 267.657 55.764 267.515 54.943 267.43 54.57 C 267.288 53.974 267.16 52.557 267.046 50.321 L 266.79 50.321 L 264.912 85.658 L 253.521 85.658 L 258.598 1.342 L 269.989 1.342 L 267.558 37.909 Z"/>';
  function Logo(props) {
    // Figma `logo` type=raster (decision 0309): Gio's raster wordmark, a PNG (black on transparent) used as a mask over
    // currentColor, so it keeps text/strong in every colour mode. `src` = the PNG's URL (the page knows its asset path).
    // type=mega-raster (decision 0311): the same mask, Gio's low-fi pixel wordmark (100 × 30 px source, upscaled ×8 nearest).
    if (props.type === 'raster' || props.type === 'mega-raster') {
      return h('span', Object.assign({ className: cx('hm-logo', props.className), 'data-type': props.type, 'aria-hidden': 'true',
        style: Object.assign({ '--hm-logo-src': 'url("' + props.src + '")' }, props.style) }, omit(props, ['className', 'type', 'src', 'style'])));
    }
    return h('svg', Object.assign({
      className: cx('hm-logo', props.className), xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 290 87', width: 290, height: 87,
      preserveAspectRatio: 'xMinYMin meet', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false',
      dangerouslySetInnerHTML: { __html: LOGO_PATHS }
    }, omit(props, ['className', 'type', 'src'])));
  }

  /* ── Header ─────────────────────────────────────────────────────────────
     Figma: `header` (device=desktop | mobile). Composition: logo (wordmark, 0183), Tabs (desktop), actions, menu (mobile), 1px rule.
     `device` omitted → responsive: both the menu button and the tabs are rendered and CSS shows one of them (see components.css). */
  function HamburgerIcon() { return icon('icon-bars-three'); }
  function ArrowUpIcon() { return icon('icon-arrow-up'); }
  function ArrowDownIcon() { return icon('icon-arrow-down'); }

  function Header(props) {
    var device = props.device || 'responsive';
    var showMenu = device !== 'desktop';
    var showTabs = device !== 'mobile' && !!props.tabs;
    var hasSearch = !!(props.search || props.searchHref);
    // The home link (decision 0176): one tab stop, accessible name = the store name. With a logo (the wordmark, decision
    // 0183) the name is visually hidden: the wordmark already reads HIGHMUZIK. Without a logo the name shows in its
    // bordered box. Without homeHref the same content sits in a plain div. On the home page the link stays clickable:
    // the storefront reloads the page (scripts/site.js, soft navigation).
    var homeTag = props.homeHref ? 'a' : 'div';
    var homeAttrs = { className: 'hm-header__home' };
    if (props.homeHref) homeAttrs.href = props.homeHref;
    var nameAttrs = { className: 'hm-header__name label-medium' };
    // Figma `store name` state=active (2026-11-14): on the home page the store name is lit like the tab of the current section
    if (props.homeCurrent) { nameAttrs['data-state'] = 'active'; if (props.homeHref) homeAttrs['aria-current'] = 'page'; }

    return h('header', Object.assign({
      className: cx('hm-header', props.className),
      'data-device': device
    }, omit(props, ['device', 'logo', 'storeName', 'homeHref', 'homeCurrent', 'tabs', 'actions', 'search', 'searchHref', 'searchLabel', 'onMenuClick', 'menuLabel', 'menuProps', 'className', 'children'])),
      h('div', { className: 'hm-header__row' },
        h('div', { className: 'hm-header__leading' },
          showMenu ? h(Button, Object.assign({ className: 'hm-header__menu', hierarchy: 'secondary', leadingIcon: h(HamburgerIcon), 'aria-label': props.menuLabel || 'Menu', onClick: props.onMenuClick }, props.menuProps)) : null,
          (props.logo || props.storeName) ? h(homeTag, homeAttrs,
            props.logo ? h('span', { className: 'hm-header__logo' }, props.logo) : null,
            props.storeName ? (props.logo ? h('span', { className: 'hm-visually-hidden' }, props.storeName) : h('span', nameAttrs, props.storeName)) : null) : null),
        showTabs ? h('div', { className: 'hm-header__tabs' }, props.tabs) : null,
        (props.actions || hasSearch) ? h('div', { className: 'hm-header__trailing' },
          // Figma boolean `search` (2026-11-12): desktop = the search field (input type=search, 280 wide) before the
          // actions; mobile = a secondary icon Button (magnifier, like the hamburger) that leads to the search page
          hasSearch && device !== 'mobile' && props.search ? h('div', { className: 'hm-header__search' }, props.search) : null,
          hasSearch && device !== 'desktop' && props.searchHref ? h(Button, { className: 'hm-header__search-link', hierarchy: 'secondary',
            href: props.searchHref, leadingIcon: h(SearchIcon), 'aria-label': props.searchLabel || 'Search' }) : null,
          props.actions) : null),
      h('div', { className: 'hm-header__rule', role: 'presentation' }));
  }

  /* ── Breadcrumbs ────────────────────────────────────────────────────────
     Figma: `breadcrumbs` (one component that fills its parent; the identical device variants went in 0122). `trail` = body/medium items separated by "/", padding `small`, one line
     (scrolls sideways when too long), 1px rule below. PDP only: the PLP shows ActiveFilter instead (0041).
     Items with `href` are links (the last one too: the PDP trail is section / genre, both links, 0122); a last item
     without `href` is the current page (aria-current). The "/" sits inside the item, hidden from AT, so the list
     holds only the path. */
  function Breadcrumbs(props) {
    var items = (props.items || []).filter(function (it) { return typeof it === 'string' ? it : it && it.label; });
    var nodes = items.map(function (it, i) {
      var last = i === items.length - 1;
      var label = typeof it === 'string' ? it : it.label;
      var href = typeof it === 'string' ? null : it.href;
      return h('li', { key: i, className: 'hm-breadcrumbs__item' },
        i > 0 ? h('span', { className: 'hm-breadcrumbs__sep', 'aria-hidden': 'true' }, '/') : null,
        href
          ? h('a', { href: href }, label)
          : h('span', last ? { 'aria-current': 'page' } : null, label));
    });
    return h('nav', Object.assign({
      className: cx('hm-breadcrumbs', props.className),
      'aria-label': props['aria-label'] || 'Breadcrumb'
    }, omit(props, ['items', 'className', 'aria-label'])),
      h('ol', { className: 'hm-breadcrumbs__list body-medium' }, nodes),
      h('div', { className: 'hm-breadcrumbs__rule', role: 'presentation' }));
  }

  /* ── ActiveFilter ───────────────────────────────────────────────────────
     Figma: page `active filter` → `active filter` (device=desktop|mobile, 2026-11-10, decision 0041). The PLP's row in
     place of the breadcrumbs: the filter reached from a link (artist, label, genre, tag) as one removable EntityChip
     (medium on desktop, large on mobile: the consumer picks the size), padding `small`, 1px rule below — the
     breadcrumbs' frame. A labelled group, not a nav: it is not a path. Render nothing (or hide it) when no filter is active. */
  function ActiveFilter(props) {
    return h('div', Object.assign({
      className: cx('hm-active-filter', props.className),
      role: 'group',
      'aria-label': props['aria-label'] || 'Active filter'
    }, omit(props, ['className', 'aria-label', 'children'])),
      h('div', { className: 'hm-active-filter__row' }, props.children),
      h('div', { className: 'hm-active-filter__rule', role: 'presentation' }));
  }

  /* ── Tag / TagGroup ─────────────────────────────────────────────────────
     Figma: `tag item` (size extra small | small | medium, bg surface/support-1, body text) and `tag group` (wrap, gap 4). */
  var TAG_TYPE = { 'extra-small': 'body-extra-small', small: 'body-extra-small', medium: 'body-small', large: 'body-medium' };   // Figma text style per size
  function Tag(props) {
    var size = props.size || 'small';
    // href: the tag is a link (shop: the PLP filtered by it). Hover / pressed / focus come from the pseudo-classes (decision 0292);
    // `state` forces one for docs (0009).
    return h(props.href ? 'a' : 'span', Object.assign({
      className: cx('hm-tag', props.className),
      'data-size': size,
      // kind (decision 0278): a shop tag is on surface/support-2, a genre (default) on surface/support-1
      'data-kind': props.kind === 'tag' ? 'tag' : undefined,
      'data-state': props.state && props.state !== 'default' ? props.state : undefined
    }, omit(props, ['size', 'kind', 'state', 'children', 'className', '_typeClass'])),
      h('span', { className: cx('hm-tag__label', props._typeClass || TAG_TYPE[size]) }, props.children));
  }

  function TagGroup(props) {
    return h('ul', Object.assign({
      className: cx('hm-tag-group', props.className)
    }, omit(props, ['children', 'className'])),
      React.Children.map(props.children, function (c, i) { return c ? h('li', { key: i, className: 'hm-tag-group__item' }, c) : null; }));
  }

  /* ── PlayerButton ───────────────────────────────────────────────────────
     Figma: `player button` (state default | playing). icon 24 + label body/medium, gap 0. */
  function PlayIcon() { return icon('icon-play'); }
  function PauseIcon() { return icon('icon-pause'); }
  /* Figma: `_player button-icon` (building block, state default | playing): the 24px play/pause icon.
     Internal, like the `_` component in Figma: PlayerButton exposes its state as the nested `playing` prop. */
  function PlayerButtonIcon(props) {
    return h('span', { className: 'hm-player-button__icon', 'aria-hidden': 'true' },
      h(PlayPauseIcons));
  }
  /* Both icons are always in the markup; CSS shows one from the nearest [data-playing] ancestor.
     So a static page (no React at runtime) can switch play ↔ pause by flipping one attribute. */
  function PlayPauseIcons() {
    return h(React.Fragment, null,
      h('span', { className: 'hm-icon-play' }, h(PlayIcon)),
      h('span', { className: 'hm-icon-pause' }, h(PauseIcon)));
  }
  /* Figma: `player button` (state default | hover | pressed | disabled) + nested exposed `_player button-icon`.
     Interaction states come from :hover / :active / :disabled; `state` pins one for documentation only. */
  function PlayerButton(props) {
    var playing = !!props.playing;
    var disabled = !!props.disabled || props.state === 'disabled';
    var attrs = Object.assign({
      type: 'button',
      className: cx('hm-player-button', props.className),
      'data-playing': playing ? 'true' : 'false',
      'aria-pressed': playing ? 'true' : 'false',
      disabled: disabled
    }, omit(props, ['playing', 'disabled', 'state', 'children', 'className']));
    if (props.state && props.state !== 'default') attrs['data-state'] = props.state;
    return h('button', attrs,
      h(PlayerButtonIcon, { playing: playing }),
      h('span', { className: 'hm-player-button__label body-medium' }, props.children));
  }

  /* ── IconButton ─────────────────────────────────────────────────────────
     Figma: `icon button` (state default | hover | pressed | disabled), 24 × 24, icon fills the box.
     Same colour logic as PlayerButton: action/floating/foreground/* on the icon, background/* on the box.
     Icon-only: an accessible name (aria-label) is required. Interaction states come from
     :hover / :active / :disabled; `state` pins one for documentation only. */
  function IconButton(props) {
    var disabled = !!props.disabled || props.state === 'disabled';
    var attrs = Object.assign({
      type: 'button',
      className: cx('hm-icon-button', props.className),
      disabled: disabled
    }, omit(props, ['icon', 'disabled', 'state', 'children', 'className']));
    if (props.state && props.state !== 'default') attrs['data-state'] = props.state;
    return h('button', attrs,
      h('span', { className: 'hm-icon-button__icon', 'aria-hidden': 'true' }, props.icon || h(PlayIcon)));
  }

  /* ── Player ─────────────────────────────────────────────────────────────
     Figma: `player` (device mobile | desktop) + building block `_player controls` (state default | playing).
     The sample player docked at the bottom of the site. Presentational: it renders the current sample and the
     native audio element; the site owns playback, the queue, docking and the slide in/out (apps/storefront).
     Desktop row: actions · now playing (fill) · _player controls · native player (326) · close.
     Mobile column: now playing + close / actions · _player controls / native player. */
  function PreviousIcon() { return icon('icon-skip-back'); }
  function NextIcon() { return icon('icon-skip-forward'); }
  function CloseIcon() { return icon('icon-x'); }
  function ShuffleIcon() { return icon('icon-shuffle'); }   // TEMPORARY icon (0273)
  /* Figma: `_player controls` (state default | playing): position "n of total" + previous · play/pause · next.
     Internal (0008): Player exposes its state as `playing`. Previous/next are disabled at the ends of the queue. */
  function PlayerControls(props) {
    var index = props.index || 1, total = props.total || 1;
    return h('div', { className: 'hm-player__controls' },
      h('span', { className: 'hm-player__position body-medium', 'aria-hidden': 'true' }, index + ' of ' + total),
      h('div', { className: 'hm-player__transport' },
        h(IconButton, { className: 'hm-player__previous', icon: h(PreviousIcon), 'aria-label': 'Previous sample', disabled: index <= 1, onClick: props.onPrevious }),
        h(IconButton, { className: 'hm-player__toggle', icon: h(PlayPauseIcons), 'aria-label': props.playing ? 'Pause' : 'Play', onClick: props.onTogglePlay }),
        h(IconButton, { className: 'hm-player__next', icon: h(NextIcon), 'aria-label': 'Next sample', disabled: index >= total, onClick: props.onNext }),
        // shuffle (decision 0273): only for a "Play all" queue, hidden otherwise; on = aria-pressed, drawn with the pressed tint
        h(IconButton, { className: 'hm-player__shuffle', icon: h(ShuffleIcon), 'aria-label': 'Shuffle', 'aria-pressed': props.shuffled ? 'true' : 'false',
          hidden: !props.shuffleAvailable, onClick: props.onShuffle })));
  }
  function Player(props) {
    var device = props.device || 'responsive';
    var img = props.image || {};
    return h('section', Object.assign({
      className: cx('hm-player', props.className),
      'data-device': device,
      'data-playing': props.playing ? 'true' : 'false',
      'aria-label': props['aria-label'] || 'Player'
    }, omit(props, ['device', 'image', 'sampleTitle', 'productName', 'index', 'total', 'playing', 'src',
                    'actions', 'onPrevious', 'onNext', 'onTogglePlay', 'onClose', 'audioRef', 'className', 'aria-label'])),
      // Figma: `now playing` — image 48 + title row (sample number · sample title / product name)
      h('div', { className: 'hm-player__now' },
        h('div', { className: 'hm-player__image' }, img.src ? h('img', { src: img.src, srcSet: img.srcSet, sizes: img.srcSet ? img.sizes || '48px' : undefined, alt: img.alt || '', width: 48, height: 48 }) : null),
        h('p', { className: 'hm-player__title body-medium', 'aria-live': 'polite' },
          // sample number = position of the sample in the queue, as on the sample buttons (decision 0056)
          h('span', { className: 'hm-player__number' }, props.index || 1),
          h('span', { className: 'hm-player__names' },
            h('span', { className: 'hm-player__sample' }, props.sampleTitle),
            h('span', { className: 'hm-player__product' }, props.productName)))),
      props.actions ? h('div', { className: 'hm-player__actions' }, props.actions) : null,
      h(PlayerControls, { index: props.index, total: props.total, playing: props.playing,
        shuffleAvailable: props.shuffleAvailable, shuffled: props.shuffled, onShuffle: props.onShuffle,
        onPrevious: props.onPrevious, onNext: props.onNext, onTogglePlay: props.onTogglePlay }),
      // Figma: `native player` slot — the browser's own audio controls (seek, time, volume)
      h('div', { className: 'hm-player__native' },
        h('audio', { className: 'hm-player__audio', controls: true, preload: 'none', src: props.src || undefined, ref: props.audioRef })),
      h(IconButton, { className: 'hm-player__close', icon: h(CloseIcon), 'aria-label': 'Close player', onClick: props.onClose }));
  }

  /* ── ProductInfo ────────────────────────────────────────────────────────
     Figma: `product info` (device=desktop | mobile). Inner grid 3 cols × 2 rows:
     row 1 = details (title row, release info, tags, description, grading, cover, conditions), row 2 = samples
     (desktop: middle column; mobile: full width, horizontal). Breakpoint via CSS (`--mobile`, tokens.json).
     Type: name/price/release = body-extra-large (desktop) · body-large (mobile); responsive = both, the --mobile class wins below the breakpoint. */
  function ProductInfo(props) {
    var device = props.device || 'responsive';
    var headType = device === 'desktop' ? 'body-extra-large' : device === 'mobile' ? 'body-large' : 'body-extra-large body-large--mobile';
    return h('section', Object.assign({
      className: cx('hm-product-info', props.className),
      'data-device': device
    }, omit(props, ['device', 'title', 'price', 'releaseInfo', 'tags', 'description', 'grading', 'cover', 'conditions', 'samples', 'headingLevel', 'className', 'children'])),
      h('div', { className: 'hm-product-info__details' },
        h('div', { className: 'hm-product-info__title-block' },
          h('div', { className: 'hm-product-info__title-row' },
            h('h' + (props.headingLevel || 1), { className: cx('hm-product-info__name', headType) }, props.title),
            props.price != null ? h('p', { className: cx('hm-product-info__price', headType) }, props.price) : null),
          props.releaseInfo ? h('p', { className: cx('hm-product-info__release', headType) }, props.releaseInfo) : null),
        props.tags ? h('div', { className: 'hm-product-info__tags' }, props.tags) : null,
        (props.description || props.grading || props.cover || props.conditions)
          ? h('div', { className: 'hm-product-info__description-block' },
              props.description ? h('p', { className: 'hm-product-info__description body-medium' }, props.description) : null,
              props.grading ? h('p', { className: 'hm-product-info__grading body-medium' }, props.grading) : null,
              props.cover ? h('p', { className: 'hm-product-info__cover body-medium' }, props.cover) : null,
              props.conditions ? h('p', { className: 'hm-product-info__conditions body-medium' }, props.conditions) : null)
          : null),
      props.samples ? h('div', { className: 'hm-product-info__samples' }, props.samples) : null);
  }

  /* ── ProductCard ────────────────────────────────────────────────────────
     Figma: `product card` (device=desktop | mobile), page PDP. One markup for both variants; CSS grid places the blocks:
       desktop: 9-col grid · image 2 cols · info 3 cols (title block, tags, samples; gap 16) ·
                purchase 4 cols (button fill medium "Add to bag", price, then description + grading below; gap 8)
       mobile:  12-col grid · image 4 cols · info (title block, description, tags, samples; gap 8) + purchase (button
                hug small "Add", price, right-aligned) share the other 8 cols.
     In Figma the description sits in different frames per variant (auto layout cannot move it); here it is one node.
     Responsive (no device): both buttons are rendered and CSS shows one per breakpoint (labels and sizes differ). */
  var CARD_TYPE = {
    desktop:    { head: 'body-large', meta: 'body-medium', tag: 'large' },
    mobile:     { head: 'body-medium', meta: 'body-small', tag: 'small' },
    responsive: { head: 'body-large body-medium--mobile', meta: 'body-medium body-small--mobile', tag: 'large', tagType: 'body-medium body-extra-small--mobile' }
  };
  var useId = React.useId || function () { return React.useRef('hm-' + Math.random().toString(36).slice(2, 8)).current; };
  /* ── Badge (Figma page `media` → `badge` 2869:5, decision 0338) ──
     A short word on a record photo, top right, inset small: "Sold out". Tag anatomy (padding 4/8), body/medium on
     desktop, body/extra-small on mobile (Gio 2026-12-28, Figma device=desktop | mobile), text/strong on surface/accent. Figma `product image` boolean `badge`; here the `badge` prop of ProductCard,
     ProductTile and Gallery (first photo). */
  function Badge(props) {
    return h('span', Object.assign({}, omit(props, ['className', 'children']), { className: cx('hm-badge body-medium body-extra-small--mobile', props.className) }), props.children);
  }
  function ProductCard(props) {
    var device = props.device || 'responsive';
    var t = CARD_TYPE[device];
    var titleId = useId();
    var img = props.image;
    var tags = props.tags || [];
    function addButton(d) {
      return h(Button, {
        key: d,
        hierarchy: 'secondary',
        size: d === 'mobile' ? 'small' : 'medium',
        className: 'hm-product-card__add',
        'data-device': d,
        href: props.addHref,   // trade listings: a link to the offer page ("Make an offer"), not a bag button
        onClick: props.onAdd,
        'aria-describedby': titleId
      }, d === 'mobile' ? (props.addLabelShort || 'Add') : (props.addLabel || 'Add to bag'));
    }
    return h('article', Object.assign({
      className: cx('hm-product-card', props.className),
      'data-device': device,
      'data-state': props.state && props.state !== 'default' ? props.state : undefined,   // doc-only pin (0009)
      'aria-labelledby': titleId
    }, omit(props, ['device', 'state', 'image', 'href', 'title', 'releaseInfo', 'price', 'description', 'grading', 'cover', 'conditions', 'tags', 'samples',
                    'onAdd', 'addHref', 'addLabel', 'addLabelShort', 'button', 'badge', 'headingLevel', 'className', 'children'])),
      // href: the cover becomes the link to the product page (no visual change; the link style is not designed yet)
      h(props.href ? 'a' : 'div', props.href ? { className: 'hm-product-card__image', href: props.href, 'aria-labelledby': titleId } : { className: 'hm-product-card__image' },
        img && img.src ? h('img', { src: img.src, srcSet: img.srcSet, sizes: img.srcSet ? img.sizes : undefined, alt: img.alt || '', loading: 'lazy' }) : null,
        props.badge ? h(Badge, { className: 'hm-photo-badge' }, props.badge) : null),
      h('div', { className: 'hm-product-card__info' },
        h('div', { className: 'hm-product-card__title-block' },
          h('h' + (props.headingLevel || 2), { id: titleId, className: cx('hm-product-card__name', t.head) }, props.title),
          props.releaseInfo ? h('p', { className: cx('hm-product-card__release', t.head) }, props.releaseInfo) : null),
        tags.length ? h(TagGroup, { className: 'hm-product-card__tags' },
          tags.map(function (tag, i) {
            var o = typeof tag === 'string' ? { label: tag } : tag;
            return h(Tag, { key: i, size: t.tag, _typeClass: t.tagType, href: o.href, kind: o.kind }, o.label);
          })) : null,
        props.samples ? h('div', { className: 'hm-product-card__samples' }, props.samples) : null),
      h('div', { className: 'hm-product-card__purchase' },
        props.button === false ? null   // Figma `button` off (decision 0207: a sale copy without a price)
          : device === 'responsive' ? [addButton('desktop'), addButton('mobile')] : addButton(device),
        props.price != null ? h('p', { className: cx('hm-product-card__price', t.head) }, props.price) : null),
      (props.description || props.grading || props.cover || props.conditions)
        ? h('div', { className: 'hm-product-card__description' },
            props.description ? h('p', { className: cx('hm-product-card__description-text', t.meta) }, props.description) : null,
            props.grading ? h('p', { className: t.meta }, props.grading) : null,
            props.cover ? h('p', { className: t.meta }, props.cover) : null,
            props.conditions ? h('p', { className: t.meta }, props.conditions) : null)
        : null);
  }

  /* ── BagItem ────────────────────────────────────────────────────────────
     Figma: page `Bag` → `bag item` (device=desktop | mobile × status=available | sold | reserved, text `notice`).
     One line of the bag = one copy (copies are unique: no quantity, Remove only). Row: cover 96 · info (title block,
     grade lines, samples; gap 8) · purchase (price, Remove secondary small; right-aligned, gap 8); gaps 16.
     sold: product name plain (decision 0078; was struck through), "SOLD OUT" in an inline Alert (alert box) beside the struck price, in the price style (decision 0064: struck =
     unavailable for good, as the disabled Button); no notice. reserved (held by someone else's checkout or by hand):
     the same line with "RESERVED" (Gio 2026-11-12, decision 0065). `notice` overrides the word. `unavailable` (before 0064) = reserved. Samples stay (Gio 2026-11-10). Desktop type = ProductCard desktop,
     mobile = ProductCard mobile. Decision 0044. */
  function BagItem(props) { return bagLine(props, true); }

  /* ── OrderItem ──────────────────────────────────────────────────────────
     Figma: page `Account` → `order item` (device=desktop | mobile; 2198:2462). One record of a past order (account › order
     detail): the BagItem anatomy without Remove (Figma description: "bag item without the remove action"); the price is
     what was paid. Always available-looking: an order line has no sold / reserved state. Decision 0101. */
  function OrderItem(props) {
    return bagLine(Object.assign({}, omit(props, ['status', 'notice', 'onRemove', 'removeLabel']), { status: 'available' }), false);
  }

  function bagLine(props, removable) {
    var device = props.device || 'responsive';
    var t = CARD_TYPE[device];
    var titleId = useId();
    var img = props.image;
    // offer / offer-expired (decision 0186): a copy bought through an accepted Best offer; offer = at the offer price (as
    // available, plus the `offer note`), offer-expired = as sold with "EXPIRED"
    var status = props.status === 'sold' ? 'sold' : (props.status === 'reserved' || props.status === 'unavailable') ? 'reserved'
      : props.status === 'offer' ? 'offer' : props.status === 'offer-expired' ? 'offer-expired' : 'available';
    var unavailable = status === 'sold' || status === 'reserved' || status === 'offer-expired';
    var NOTICE = { sold: 'SOLD OUT', reserved: 'RESERVED', 'offer-expired': 'EXPIRED' };
    return h('article', Object.assign({
      className: cx('hm-bag-item', props.className),
      'data-device': device,
      'data-status': status,
      'aria-labelledby': titleId
    }, omit(props, ['device', 'status', 'notice', 'offerNote', 'image', 'href', 'title', 'releaseInfo', 'price', 'grading', 'cover', 'conditions',
                    'samples', 'onRemove', 'removeLabel', 'headingLevel', 'className', 'children'])),
      h(props.href ? 'a' : 'div', props.href ? { className: 'hm-bag-item__image', href: props.href, tabIndex: -1, 'aria-hidden': 'true' } : { className: 'hm-bag-item__image' },
        img && img.src ? h('img', { src: img.src, srcSet: img.srcSet, sizes: img.srcSet ? img.sizes || '96px' : undefined, alt: img.alt || '', loading: 'lazy' }) : null),
      h('div', { className: 'hm-bag-item__info' },
        props.offerNote ? h('p', { className: 'hm-bag-item__offer-note body-small' }, props.offerNote) : null,
        h('div', { className: 'hm-bag-item__title-block' },
          h('h' + (props.headingLevel || 2), { id: titleId, className: cx('hm-bag-item__name', t.head) },
            props.href ? h('a', { className: 'hm-bag-item__link', href: props.href }, props.title) : props.title),
          props.releaseInfo ? h('p', { className: cx('hm-bag-item__release', t.head) }, props.releaseInfo) : null),
        (props.grading || props.cover || props.conditions)
          ? h('div', { className: 'hm-bag-item__description' },
              props.grading ? h('p', { className: t.meta }, props.grading) : null,
              props.cover ? h('p', { className: t.meta }, props.cover) : null,
              props.conditions ? h('p', { className: t.meta }, props.conditions) : null)
          : null,
        props.samples ? h('div', { className: 'hm-bag-item__samples' }, props.samples) : null),
      h('div', { className: 'hm-bag-item__purchase' },
        unavailable
          ? h('p', { className: cx('hm-bag-item__price', t.head) },
              h(Alert, { layout: 'inline', className: 'hm-bag-item__status' }, props.notice || NOTICE[status]),
              h('span', { className: 'hm-visually-hidden' }, ', not in your order, '),
              props.price != null ? h('s', null, props.price) : null)
          : props.price != null ? h('p', { className: cx('hm-bag-item__price', t.head) }, props.price) : null,
        removable ? h(Button, { hierarchy: 'secondary', size: 'small', className: 'hm-bag-item__remove', onClick: props.onRemove, 'aria-describedby': titleId },
          props.removeLabel || 'Remove') : null));
  }

  /* ── OrderRow ───────────────────────────────────────────────────────────
     Figma: page `Account` → `order row` (device=desktop | mobile; 2198:2509). One order in account › orders: the BagItem
     anatomy (cover 96 of the first record · info: heading = "Order <ref>" + date, details = "<n> records" + "Status: …" ·
     right column: total + View). The whole row is ONE link (Figma note: "View" is not a second tab stop): View is drawn
     as a secondary small Button but is a span inside the link, aria-hidden; the link's accessible name is `label`
     ("Order 1A2B3C4D, 9 Nov 2026, shipped, 39€"). Type classes as BagItem / ProductCard. Decision 0101. */
  function OrderRow(props) {
    var device = props.device || 'responsive';
    var t = CARD_TYPE[device];
    var img = props.image;
    return h('a', Object.assign({
      className: cx('hm-order-row', props.className),
      'data-device': device,
      href: props.href,
      'aria-label': props.label
    }, omit(props, ['device', 'image', 'href', 'label', 'title', 'date', 'count', 'status', 'total', 'viewLabel', 'className', 'children'])),
      h('span', { className: 'hm-bag-item__image hm-order-row__image' },
        img && img.src ? h('img', { src: img.src, srcSet: img.srcSet, sizes: img.srcSet ? img.sizes || '96px' : undefined, alt: '', loading: 'lazy' }) : null),
      h('span', { className: 'hm-bag-item__info' },
        h('span', { className: 'hm-bag-item__title-block' },
          h('span', { className: cx('hm-order-row__title', t.head) }, props.title),
          props.date ? h('span', { className: cx('hm-order-row__date', t.head) }, props.date) : null),
        h('span', { className: 'hm-bag-item__description' },
          props.count ? h('span', { className: cx('hm-order-row__count', t.meta) }, props.count) : null,
          props.status ? h('span', { className: cx('hm-order-row__status', t.meta) }, props.status) : null)),
      h('span', { className: 'hm-bag-item__purchase' },
        h('span', { className: cx('hm-order-row__total', t.head) }, props.total),
        h('span', { className: 'hm-button hm-order-row__view', 'data-hierarchy': 'secondary', 'data-size': 'small', 'aria-hidden': 'true' },
          h('span', { className: 'hm-button__label label-extra-small' }, props.viewLabel || 'View'))));
  }

  /* ── BagSummary ─────────────────────────────────────────────────────────
     Figma: page `Bag` → `bag summary` (2026-11-10; shipping estimate 2026-11-12, decision 0057). Column, gap 8: divider · `ship to` slot (a select) · subtotal row · shipping row ·
     total row (label left, value right, body/medium) · `sold out note` (an Alert, decision 0077, when the bag has sold lines:
     "1 record sold out, not included.", decision 0064) · `minimum note` (an Alert, decision 0077; Figma minimum=below: "Minimum
     order 20€. Add 8€ more to check out.", decision 0072; the consumer also disables Checkout and points its
     aria-describedby at the note) · Checkout (primary, large, fill) · note (body/small).
     Figma `destination=not served` = no total, shipping "Not available", Checkout disabled: the consumer passes that
     (total omitted, checkoutDisabled). Without `total` there is no total row (before shipping was set up). */
  function BagSummary(props) {
    var hasTotal = props.total !== undefined && props.total !== null;
    return h('section', Object.assign({
      className: cx('hm-bag-summary', props.className),
      'aria-label': props['aria-label'] || 'Summary'
    }, omit(props, ['subtotalLabel', 'subtotal', 'shippingLabel', 'shipping', 'totalLabel', 'total', 'shipTo', 'checkoutLabel', 'onCheckout', 'checkoutDisabled', 'checkoutProps', 'note', 'soldOutNote', 'soldOutNoteProps', 'minimumNote', 'minimumNoteProps', 'className', 'children', 'aria-label'])),
      h(Divider),
      props.shipTo ? h('div', { className: 'hm-bag-summary__ship-to' }, props.shipTo) : null,
      h('dl', { className: 'hm-bag-summary__rows' },
        h('div', { className: 'hm-bag-summary__row' },
          h('dt', { className: 'body-medium' }, props.subtotalLabel || 'Subtotal'),
          h('dd', { className: 'body-medium' }, props.subtotal)),
        h('div', { className: 'hm-bag-summary__row' },
          h('dt', { className: 'body-medium' }, props.shippingLabel || 'Shipping'),
          h('dd', { className: 'body-medium' }, props.shipping || 'Calculated at checkout')),
        hasTotal ? h('div', { className: 'hm-bag-summary__row' },
          h('dt', { className: 'body-medium' }, props.totalLabel || 'Total'),
          h('dd', { className: 'body-medium' }, props.total)) : null),
      props.soldOutNote || props.soldOutNoteProps
        ? h(Alert, Object.assign({}, props.soldOutNoteProps || {}, { className: 'hm-bag-summary__sold-out' }), props.soldOutNote)
        : null,
      props.minimumNote || props.minimumNoteProps
        ? h(Alert, Object.assign({}, props.minimumNoteProps || {}, { className: 'hm-bag-summary__minimum' }), props.minimumNote)
        : null,
      h(Button, Object.assign({ hierarchy: 'primary', size: 'large', className: 'hm-bag-summary__checkout', onClick: props.onCheckout, disabled: !!props.checkoutDisabled },
        props.checkoutProps || {}), props.checkoutLabel || 'Checkout'),
      props.note ? h('p', { className: 'hm-bag-summary__note body-small' }, props.note) : null);
  }

  /* ── RelatedProducts ────────────────────────────────────────────────────
     Figma: `you may also like` (device=desktop | mobile), page PDP. Top rule (border divider/strong), padding 8/0,
     title (body/medium) then the `products list` slot (gap 8). The Figma `device` variant only swaps the card variant
     inside the slot: the layout is identical, so there is no device prop here; pass ProductCards (responsive or with
     a device) as children. Titles of the cards should be one level below this heading (headingLevel + 1). */
  function RelatedProducts(props) {
    var titleId = useId();
    return h('section', Object.assign({
      className: cx('hm-related-products', props.className),
      'aria-labelledby': titleId
    }, omit(props, ['title', 'headingLevel', 'className', 'children', 'action'])),
      h('h' + (props.headingLevel || 2), { id: titleId, className: 'hm-related-products__title body-medium' }, props.title),
      h('div', { className: 'hm-related-products__list' }, props.children),
      // Figma `view all` (boolean, decision 0119): full-width action at the end, inside the container
      props.action ? h('div', { className: 'hm-related-products__action' }, props.action) : null);
  }

  /* ── ProductReturnCard ──────────────────────────────────────────────────
     Figma: `product return card` (state default | hover), page PDP. Desktop PDP: docked on the anchored gallery once
     "More for sale" covers the record; pressing it takes the page back to the record (behaviour: the page, decision
     0119). A <button>: cover 48 | name (body/small, max 2 lines) + price (body/small) | chevron up. Outlined box on
     surface/accent; hover adds surface/hover over it (stays opaque). The accessible name comes from aria-label. */
  function ProductReturnCard(props) {
    var image = props.image;
    return h('button', Object.assign({ type: 'button', className: cx('hm-return-card', props.className),
      'data-state': props.state && props.state !== 'default' ? props.state : undefined
    }, omit(props, ['image', 'name', 'price', 'className', 'state'])),
      h('span', { className: 'hm-return-card__cover' }, image && image.src ? h('img', { src: image.src, alt: image.alt || '' }) : null),
      h('span', { className: 'hm-return-card__text' },
        h('span', { className: 'hm-return-card__name body-small' }, props.name),
        props.price != null ? h('span', { className: 'hm-return-card__price body-small' }, props.price) : null),
      h('span', { className: 'hm-return-card__icon', 'aria-hidden': 'true' }, icon('icon-chevron-up-small-thin')));
  }

  /* ── Gallery ────────────────────────────────────────────────────────────
     Figma: PDP - desktop `gallery` (images stacked, gap 1, scrolls vertically) / PDP - mobile `mobile gallery`
     (horizontal swipe). Not a Figma component yet: this mirrors the PDP frames. Focusable (tabIndex 0): it is a
     scroll container, so keyboard users can scroll it. */
  function Gallery(props) {
    var images = props.images || [];
    var device = props.device || 'responsive';
    return h('div', Object.assign({
      className: cx('hm-gallery', props.className),
      'data-device': device,
      role: 'group',
      tabIndex: 0,
      'aria-label': props['aria-label'] || 'Product images'
    }, omit(props, ['images', 'device', 'badge', 'className', 'aria-label'])),
      images.map(function (img, i) {
        return h('div', { key: i, className: 'hm-gallery__item' },
          img && img.src ? h('img', { src: img.src, srcSet: img.srcSet, sizes: img.srcSet ? img.sizes : undefined, alt: img.alt || '', loading: i === 0 ? 'eager' : 'lazy' }) : null,
          i === 0 && props.badge ? h(Badge, { className: 'hm-photo-badge' }, props.badge) : null);   // first photo only
      }));
  }

  /* ══ Admin forms ═══════════════════════════════════════════════════════
     Used by the admin (Figma page BACKEND → Create). Render inside data-theme="backend" (Figma mode `backend`). */

  function SearchIcon() { return icon('icon-magnifying-glass'); }
  function ChevronDownIcon() { return icon('icon-chevron-down-small-thin'); }
  function ChevronDownLargeIcon() { return icon('icon-chevron-down-large-thin'); }   // Sort select, shown at 14
  function DragHandleIcon() { return icon('icon-bars-three'); }   // at 24 (the `drag handle` instance)

  var idCounter = 0;
  function useStableId(given) {   // React 18 useId when available (SSR-safe), else a counter
    var auto = React.useId ? React.useId() : React.useState(function () { return 'hm-' + (++idCounter); })[0];
    return given || auto;
  }

  // text area auto-grow fallback (0370): without CSS field-sizing, fit the height to the text (min-height stays the floor)
  var fieldSizing = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('field-sizing', 'content');
  function growArea(el) {
    if (!el || fieldSizing) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }

  /* ── Input ──────────────────────────────────────────────────────────────
     Figma: `input` (type text field | search | select) over the building block `_input-master`
     (size medium | compact × state default | filled | error | locked), support text = `_input-master-support text`.
     `type` is renamed `variant` (it would clash with the native input type). States map to the platform:
     filled = has a value (:placeholder-shown), error = `error` (aria-invalid), locked = `readOnly`.
     Every prop not listed in InputProps goes to the native control (name, value, onChange, required…). */
  function Input(props) {
    var variant = props.variant || 'text-field';
    var size = props.size || 'medium';
    var id = useStableId(props.id);
    var supportId = id + '-support';
    var areaRef = React.useRef(null);
    React.useLayoutEffect(function () { if (variant === 'text-area') growArea(areaRef.current); });
    var hasError = props.error !== undefined && props.error !== null && props.error !== false && props.error !== '';
    var support = hasError ? props.error : props.supportText;
    var locked = !!props.readOnly;
    // search (Figma `input` type=search, state default | filled, Gio 2026-11-12): the magnifier sits in the trailing slot;
    // with `submitLabel` it is the form's submit button. With `clearLabel` a × button sits in the leading slot, shown
    // only while the field has text (CSS :placeholder-shown, needs a placeholder); clearing is the consumer's job
    // (`onClear`; the storefront wires it in scripts/site.js).
    var isSearch = variant === 'search';
    var leading = props.leadingIcon !== undefined ? props.leadingIcon : null;
    var trailing = props.trailingIcon !== undefined ? props.trailingIcon : (variant === 'select' ? h(ChevronDownIcon) : isSearch ? h(SearchIcon) : null);
    var clearBtn = isSearch && props.clearLabel ? h('button', { type: 'button', className: 'hm-input__action hm-input__clear',
      'aria-label': props.clearLabel, onClick: props.onClear }, h(XThinIcon)) : null;
    var submitBtn = isSearch && props.submitLabel ? h('button', { type: 'submit', className: 'hm-input__action hm-input__submit',
      'aria-label': props.submitLabel }, trailing) : null;
    var own = ['variant', 'size', 'label', 'optional', 'optionalLabel', 'supportText', 'error', 'prefix', 'suffix',
               'leadingIcon', 'trailingIcon', 'className', 'style', 'id', 'children', 'placeholder', 'readOnly',
               'clearLabel', 'onClear', 'submitLabel'];
    var controlAttrs = Object.assign({
      id: id,
      className: 'hm-input__control body-medium',
      'aria-invalid': hasError ? 'true' : undefined,
      'aria-describedby': support ? supportId : undefined
    }, omit(props, own));
    var control;
    if (variant === 'select') {
      // locked select: a select has no readOnly, so it is disabled (value still visible)
      control = h('select', Object.assign(controlAttrs, { disabled: locked || props.disabled }),
        props.placeholder !== undefined ? h('option', { value: '' }, props.placeholder) : null,
        props.children);
    } else if (variant === 'text-area') {
      // Figma `input` type=text area → `_input-master` size=multiline (2026-11-12, proposal): field min 120, text top-aligned
      // grows with the text (decision 0370): CSS field-sizing where the browser has it, else the height is set from
      // scrollHeight on every render and input (admin runs React; the static shop keeps the 120 field + resize)
      control = h('textarea', Object.assign({ rows: 4 }, controlAttrs, { placeholder: props.placeholder, readOnly: locked,
        ref: areaRef, onInput: function (e) { growArea(e.target); if (props.onInput) props.onInput(e); } }));
    } else {
      control = h('input', Object.assign({ type: variant === 'search' ? 'search' : 'text' }, controlAttrs,
        { placeholder: props.placeholder, readOnly: locked }));
    }
    return h('div', {
      className: cx('hm-input', props.className),
      style: props.style,
      'data-variant': variant,
      'data-size': size,
      'data-invalid': hasError ? 'true' : undefined,
      'data-locked': locked ? 'true' : undefined
    },
      (props.label || props.optional) ? h('label', { className: 'hm-input__top', htmlFor: id },
        h('span', { className: 'hm-input__label body-small' }, props.label),
        props.optional ? ' ' : null,   // whitespace between the two names (not rendered in the flex row)
        props.optional ? h('span', { className: 'hm-input__optional body-small' }, props.optionalLabel || 'Optional') : null) : null,
      h('div', { className: 'hm-input__field' },
        clearBtn,
        leading ? h('span', { className: 'hm-input__icon', 'aria-hidden': 'true' }, leading) : null,
        props.prefix ? h('span', { className: 'hm-input__affix body-medium', 'aria-hidden': 'true' }, props.prefix) : null,
        control,
        props.suffix ? h('span', { className: 'hm-input__affix body-medium', 'aria-hidden': 'true' }, props.suffix) : null,
        submitBtn || (trailing ? h('span', { className: 'hm-input__icon hm-input__icon--trailing', 'aria-hidden': 'true' }, trailing) : null)),
      support ? h('p', { id: supportId, className: 'hm-input__support body-small' }, support) : null);
  }

  /* ── DropZone ───────────────────────────────────────────────────────────
     Figma: page `uploads` → `drop zone` (2026-11-10; was a page-local frame on BACKEND → Create).
     surface/subtle, 1px dashed [16,16] border-divider/strong, padding 24 0, a secondary Button centred.
     The button opens the file picker; files dropped on the zone arrive the same way (onFiles). */
  function DropZone(props) {
    var inputRef = React.useRef(null);
    function pick(list) {
      var files = Array.prototype.slice.call(list || []);
      if (files.length && props.onFiles) props.onFiles(files);
    }
    return h('div', Object.assign({
      className: cx('hm-drop-zone', props.className),
      onDragOver: function (e) { if (!props.disabled) e.preventDefault(); },
      onDrop: function (e) { e.preventDefault(); if (!props.disabled) pick(e.dataTransfer.files); }
    }, omit(props, ['label', 'accept', 'multiple', 'onFiles', 'disabled', 'className', 'name', 'onTakePhoto', 'takePhotoLabel'])),
      // Figma `buttons` row (gap 8): Browse … + the boolean `take photo` (admin → Take photo, decision 0200) = onTakePhoto set
      h('div', { className: 'hm-drop-zone__buttons' },
        h(Button, { hierarchy: 'secondary', size: 'medium', disabled: props.disabled, onClick: function () { inputRef.current && inputRef.current.click(); } }, props.label),
        props.onTakePhoto ? h(Button, { hierarchy: 'secondary', size: 'medium', disabled: props.disabled, onClick: props.onTakePhoto }, props.takePhotoLabel || 'Take photo') : null),
      h('input', { ref: inputRef, type: 'file', name: props.name, accept: props.accept, multiple: props.multiple, hidden: true, tabIndex: -1,
        onChange: function (e) { pick(e.target.files); e.target.value = ''; } }));
  }

  /* ── FileList / FileItem ────────────────────────────────────────────────
     Figma: page `uploads` → `file item` (2026-11-10): type audio | image, state default | dragging (the dragged row,
     surface/base), booleans handle (= FileList onMove), featured, title field (= children). A row: [drag handle] · [thumbnail 40 | play] position name (featured) · [remove ×].
     Gaps: list 8, row 16, content 8 (Figma). Reorder: drag a row (pointer): the other rows shift live to the order it would have on drop; or ↑ ↓ on the handle
     (keyboard), announced in a polite live region. FileList numbers the rows ("01", "02"…) in the shown order,
     so positions follow the preview while dragging. */
  var FileListContext = React.createContext(null);

  var blankImage = null;   // a transparent 1×1 image, to replace the browser drag image
  function blankDragImage() {
    if (!blankImage) { blankImage = new Image(1, 1); blankImage.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; }
    return blankImage;
  }

  /* useDragOrder (decision 0129: the one drag & drop of the admin, extracted from FileList). A list whose rows the
     user reorders by dragging (pointer) or with ↑ ↓ on a handle (keyboard). While dragging, the DOM keeps the old
     order and the rows are translated to where they would be after the drop (the others shift live); committed on
     drop, reverted on dragend elsewhere. Moving DOM nodes during a native drag would cancel the drop in Chromium.
     opts: count, keyOf(i), nameOf(i), onMove(from, to) (null = fixed order), handleSelector (the handle that keeps the
     focus after a keyboard move). Returns { listRef, listProps, rowProps(i), slot(i), keyboardMove(from, to), drag, live }:
     the caller spreads listProps on the list element (<ol>, <ul>, <tbody>) and rowProps(i) on each row. */
  function useDragOrder(opts) {
    var listRef = React.useRef(null);
    var tops = React.useRef({});          // layout top of each row by key, for the keyboard-move slide (FLIP)
    var focusKey = React.useRef(null);    // keyboard move: the row whose handle keeps the focus
    var dropped = React.useRef(false);    // drop: the preview becomes the order, without sliding again
    // drag = { from, to, rows: [{ top, height }], gap, grab, over }
    var dragState = React.useState(null), drag = dragState[0], setDrag = dragState[1];
    var dragRef = React.useRef(null);
    var liveState = React.useState(''), live = liveState[0], setLive = liveState[1];
    var move = opts.onMove, count = opts.count;
    React.useEffect(function () { if (move) blankDragImage(); }, [!!move]);   // loaded before the first drag

    function update(next) { dragRef.current = next; setDrag(next); }
    function itemName(i) { return (opts.nameOf && opts.nameOf(i)) || ('item ' + (i + 1)); }
    function commit(from, to, viaKeyboard) {
      if (from === to) return;
      if (viaKeyboard) focusKey.current = opts.keyOf(from); else dropped.current = true;
      setLive(itemName(from) + ', position ' + (to + 1) + ' of ' + count);
      move(from, to);
    }
    // where row i shows (0-based) and how far it is translated, for the current preview
    function slot(i) {
      if (!drag || drag.from === drag.to) return { pos: i, dy: 0 };
      var f = drag.from, t = drag.to, r = drag.rows, step = r[f].height + drag.gap;
      if (i === f) return { pos: t, dy: t > f ? r[t].top + r[t].height - r[f].top - r[f].height : r[t].top - r[f].top };
      if (f < t && i > f && i <= t) return { pos: i - 1, dy: -step };
      if (t < f && i >= t && i < f) return { pos: i + 1, dy: step };
      return { pos: i, dy: 0 };
    }

    React.useLayoutEffect(function () {
      var list = listRef.current; if (!list) return;
      var animate = !dropped.current && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      var settle = dropped.current; dropped.current = false;
      var next = {};
      Array.prototype.forEach.call(list.children, function (li) {
        var key = li.getAttribute('data-key');
        if (key === null) return;
        next[key] = li.offsetTop;
        var dy = tops.current[key] !== undefined ? tops.current[key] - li.offsetTop : 0;
        if (settle) {                       // the preview translate is gone and the row is in its new DOM place: no slide
          li.style.transition = 'none'; li.getBoundingClientRect(); li.style.transition = '';
        } else if (dy && animate) {         // keyboard move: slide from the old place
          li.style.transition = 'none'; li.style.transform = 'translateY(' + dy + 'px)';
          li.getBoundingClientRect();
          li.style.transition = ''; li.style.transform = '';
        }
      });
      tops.current = next;
      if (focusKey.current !== null) {
        var handle = list.querySelector('[data-key="' + focusKey.current + '"] ' + (opts.handleSelector || '.hm-drag-handle'));
        focusKey.current = null;
        if (handle && document.activeElement !== handle) handle.focus();
      }
    });

    function onDragStart(i, e) {
      // selecting text in a field of the row (e.g. a sample title) must not drag the row
      if (e.target.closest && e.target.closest('input, textarea, select')) { e.preventDefault(); return; }
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', itemName(i)); } catch (err) { /* Firefox starts a drag only with data */ }
      var list = listRef.current, lis = list.children, listTop = list.getBoundingClientRect().top;
      // measured from the list's own box, so it works for a <tbody> too (its rows' offsetParent is the table)
      var rows = Array.prototype.map.call(lis, function (li) { var b = li.getBoundingClientRect(); return { top: b.top - listTop, height: b.height }; });
      // no browser drag image (a static snapshot): the row itself follows the pointer, so its position number
      // follows the preview, and the list shows the empty slot where it will land
      if (blankDragImage().complete && e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(blankDragImage(), 0, 0);
      var li = lis[i];
      update({ from: i, to: i, rows: rows, gap: parseFloat(getComputedStyle(list).rowGap) || 0,
        grab: e.clientY - li.getBoundingClientRect().top });
      function follow(ev) {             // document-wide, so the row keeps following outside the list
        var d = dragRef.current; if (!d || !ev.clientY) return;
        li.style.transform = 'translateY(' + (ev.clientY - list.getBoundingClientRect().top - d.grab - d.rows[d.from].top) + 'px)';
      }
      document.addEventListener('dragover', follow);
      li.addEventListener('dragend', function stop() {
        document.removeEventListener('dragover', follow); li.removeEventListener('dragend', stop);
        li.style.transform = '';         // back to its slot (or, after a drop, it already is in the new one)
      });
    }
    // the slot of the dragged row: how many other rows have their middle above its middle, measured on the list
    // without the dragged row (fixed geometry, so the rows don't flicker while they shift)
    function slotAt(clientY) {
      var d = dragRef.current, r = d.rows, step = r[d.from].height + d.gap;
      var mid = clientY - listRef.current.getBoundingClientRect().top - d.grab + r[d.from].height / 2, n = 0;
      r.forEach(function (row, k) {
        if (k === d.from) return;
        if (row.top - (k > d.from ? step : 0) + row.height / 2 < mid) n++;
      });
      return n;
    }

    var listProps = !move ? { ref: listRef } : {
      ref: listRef,
      'data-dragging': drag ? 'true' : undefined,
      onDragOver: function (e) {
        var d = dragRef.current; if (!d) return;
        e.preventDefault();
        var to = slotAt(e.clientY);
        if (to !== d.to || !d.over) update(Object.assign({}, d, { to: to, over: true }));
      },
      // left the list (or Escape, which fires a dragleave): on dragend the old order comes back
      onDragLeave: function (e) {
        var d = dragRef.current; if (!d) return;
        var b = listRef.current.getBoundingClientRect();
        if (e.clientX <= b.left || e.clientX >= b.right || e.clientY <= b.top || e.clientY >= b.bottom) update(Object.assign({}, d, { over: false }));
      },
      onDrop: function (e) {
        var d = dragRef.current; if (!d) return;
        e.preventDefault(); update(null); commit(d.from, d.to);
      }
    };
    function rowProps(i) {
      var s = slot(i), key = opts.keyOf(i);
      return {
        key: key,
        'data-key': key,
        'data-dragged': drag && drag.from === i ? 'true' : undefined,
        style: s.dy && !(drag && drag.from === i) ? { transform: 'translateY(' + s.dy + 'px)' } : undefined,   // the dragged row follows the pointer (set in onDragStart)
        draggable: move ? true : undefined,
        onDragStart: move ? function (e) { onDragStart(i, e); } : undefined,
        // Chromium fires no drop when the pointer is over the drag source, and the dragged row is translated under it:
        // so dragend commits the preview while the pointer is still on the list, and reverts it otherwise
        onDragEnd: move ? function () { var d = dragRef.current; if (!d) return; update(null); if (d.over) commit(d.from, d.to); } : undefined
      };
    }
    return { listRef: listRef, listProps: listProps, rowProps: rowProps, slot: slot, drag: drag, live: live,
      keyboardMove: move ? function (from, to) { commit(from, to, true); } : null };
  }

  /* DragHandle (Figma: `drag handle` = icon `bars-three` 24, in `file item`, `listing row`, `listings table row`;
     decision 0129): the chromeless 24 × 24 button that starts a keyboard move (↑ ↓) of its row. Pointer drags start
     on the whole row (useDragOrder). */
  function DragHandle(props) {
    function onKey(e) {
      if (e.key === 'ArrowUp' && props.index > 0) { e.preventDefault(); props.onMove(props.index, props.index - 1); }
      if (e.key === 'ArrowDown' && props.index < props.count - 1) { e.preventDefault(); props.onMove(props.index, props.index + 1); }
    }
    return h('button', Object.assign({ type: 'button' }, omit(props, ['index', 'count', 'onMove', 'name', 'className', 'label']), {
      className: cx('hm-drag-handle', props.className),
      'aria-label': props.label || ('Move ' + (props.name || 'item') + ', position ' + (props.index + 1) + ' of ' + props.count + ' (arrow up / down)'),
      onKeyDown: props.onMove ? onKey : undefined
    }), h('span', { className: 'hm-drag-handle__icon', 'aria-hidden': 'true' }, h(DragHandleIcon)));
  }

  function FileList(props) {
    var items = React.Children.toArray(props.children);
    var move = props.onMove;
    var d = useDragOrder({ count: items.length, onMove: move, handleSelector: '.hm-file-item__handle',
      keyOf: function (i) { return items[i].key || i; },
      nameOf: function (i) { var c = items[i]; return c && c.props && c.props.name; } });
    return h(React.Fragment, null,
      h('ol', Object.assign({ className: cx('hm-file-list', props.className) }, d.listProps, omit(props, ['onMove', 'children', 'className'])),
        items.map(function (child, i) {
          var s = d.slot(i);
          return h('li', Object.assign({ className: 'hm-file-list__item' }, d.rowProps(i)),
            h(FileListContext.Provider, { value: { index: s.pos, count: items.length, move: d.keyboardMove } }, child));
        })),
      move ? h('span', { className: 'hm-file-list__status', role: 'status', 'aria-live': 'polite' }, d.live) : null);
  }

  function FileItem(props) {
    var ctx = React.useContext(FileListContext) || { index: 0, count: 1 };
    var position = props.position !== undefined ? props.position : String(ctx.index + 1).padStart(2, '0');
    var name = props.name;
    var playable = !!props.onTogglePlay;
    var hasBody = !!props.children;
    var remove = props.onRemove ? h(IconButton, { className: 'hm-file-item__remove', icon: h(CloseIcon), 'aria-label': props.removeLabel || ('Remove ' + name), onClick: props.onRemove }) : null;
    return h('div', Object.assign({
      className: cx('hm-file-item', props.className),
      'data-media': props.image ? 'image' : (playable ? 'audio' : undefined),
      'data-body': hasBody ? 'true' : undefined
    }, omit(props, ['name', 'position', 'image', 'featured', 'featuredLabel', 'playing', 'onTogglePlay', 'onRemove', 'removeLabel', 'reorderLabel', 'className', 'children'])),
      ctx.move ? h(DragHandle, { className: 'hm-file-item__handle', index: ctx.index, count: ctx.count, onMove: ctx.move, name: name, label: props.reorderLabel }) : null,
      // with children (e.g. the sample title Input, Figma `sample row` 2095:20507): a full-width column,
      // `file row` (content + remove, gap 16) above the children (gap 16)
      h(hasBody ? 'div' : React.Fragment, hasBody ? { className: 'hm-file-item__body' } : null,
      h(hasBody ? 'div' : React.Fragment, hasBody ? { className: 'hm-file-item__row' } : null,
      h('div', { className: 'hm-file-item__content' },
        props.image ? h('span', { className: 'hm-file-item__thumb' }, props.image.src ? h('img', { src: props.image.src, alt: props.image.alt || '' }) : null) : null,
        playable ? h(IconButton, { 'data-playing': props.playing ? 'true' : 'false', 'aria-pressed': !!props.playing, 'aria-label': (props.playing ? 'Pause ' : 'Play ') + name,
          icon: h(PlayPauseIcons), onClick: props.onTogglePlay }) : null,
        h('span', { className: 'hm-file-item__position body-medium' }, position),
        h('span', { className: 'hm-file-item__name body-medium' }, name),
        props.featured ? h('span', { className: 'hm-file-item__featured body-medium' }, props.featuredLabel || '(featured)') : null),
      hasBody ? remove : null),
      props.children || null),
      hasBody ? null : remove);
  }

  /* ── Alert ──────────────────────────────────────────────────────────────
     Figma: page `Bag` → `alert` (2026-11-14, decision 0077): a message that blocks an action or changes what the user
     gets (records left out of the order), in an alert box (surface-alert). Padding 8
     (small), surface/alert, text body/small in text/strong-invert, fills its container. A <p>: the consumer adds the
     live region / id it needs (the bag's minimum note is aria-live polite and Checkout's aria-describedby). Figma
     `layout`: block (default, a <p>) | inline (a <span>, padding 2/4 as Tag extra-small, hugs: bag item SOLD OUT /
     RESERVED, decision 0078). Not a toast:
     it stays as long as the condition holds. */
  function Alert(props) {
    var inline = props.layout === 'inline';
    return h(inline ? 'span' : 'p', Object.assign({}, omit(props, ['className', 'children', 'layout']),
      { className: cx('hm-alert body-small', props.className), 'data-layout': inline ? 'inline' : 'block' }), props.children);
  }

  /* ── Divider ────────────────────────────────────────────────────────────
     Figma: page `divider` → `divider` (2026-11-10): 1px, border/divider/strong, fills its container. Between the sections
     of the admin form. A native <hr> (a thematic break for screen readers). */
  function Divider(props) {
    return h('hr', Object.assign({}, omit(props, ['className']), { className: cx('hm-divider', props.className) }));
  }


  /* ── Trade (Figma page `Trade`, proposal 2026-11-12) ─────────────────────
     TradeNote: `trade note` — title label/small, body body/medium; gap 8 (small). No signature (Gio 2026-12-28).
     DiscogsCard: `discogs card` — 1px border-divider/strong, padding 8 (small), gap 4: label body/small text/moderate,
       handle body/large, stats body/medium, link body/medium underlined (boolean `link`).
     Step: `step` (was `trade step`, decision 0152) — number label/large in a 40 circle (1px border-divider/strong, decision 0343) + title body/large + body body/small; gap 16 (medium-small), text gap 4. */
  function TradeNote(props) {
    return h('div', Object.assign({}, omit(props, ['title', 'className', 'children', 'headingLevel']), { className: cx('hm-trade-note', props.className) }),
      h('h' + (props.headingLevel || 2), { className: 'hm-trade-note__title label-small' }, props.title || 'Why it’s not for sale'),
      h('div', { className: 'hm-trade-note__body body-medium' }, props.children));
  }
  function DiscogsCard(props) {
    return h('div', Object.assign({}, omit(props, ['label', 'handle', 'stats', 'href', 'linkLabel', 'className']), { className: cx('hm-discogs-card', props.className) }),
      h('p', { className: 'hm-discogs-card__label body-small' }, props.label || 'On Discogs'),
      h('p', { className: 'hm-discogs-card__handle body-large' }, props.handle),
      props.stats ? h('p', { className: 'hm-discogs-card__stats body-medium' }, props.stats) : null,
      props.href ? h('a', { className: 'hm-discogs-card__link body-medium', href: props.href, target: '_blank', rel: 'noopener' },
        props.linkLabel || 'View profile', h('span', { 'aria-hidden': 'true' }, ' ↗'), h('span', { className: 'hm-visually-hidden' }, ' (opens in a new tab)')) : null);
  }
  /* ── Discogs release picker (Figma page `Trade`: `release option`, `release list`, `chosen release`, `which record`) ──
     The "Which record" field of the offer form. These render the markup; apps/storefront/scripts/site.js builds the same
     markup in the browser while the trader types (keep the two in step).
     ReleaseOption: thumb 40 + title body/medium + meta body/small text/moderate; padding/gap 8 (small);
       highlighted (active option) = surface/subtle.
     ReleaseList: 1px border-divider/strong on surface/base; options, or a message; "Data from Discogs" footer always.
     ChosenRelease: same row in a 1px border-divider/strong box, Discogs link under the text, Change at the end. */
  function ReleaseOption(props) {
    return h('li', Object.assign({ role: 'option', 'aria-selected': props.highlighted ? 'true' : 'false' },
      omit(props, ['title', 'meta', 'thumb', 'highlighted', 'current', 'className']),
      { className: cx('hm-release-option', props.className), 'data-highlighted': props.highlighted ? 'true' : undefined,
        'data-current': props.current ? 'true' : undefined }),   // Figma state=current (decision 0199): title underlined
      props.thumb ? h('img', { className: 'hm-release-option__thumb', src: props.thumb, alt: '', width: 40, height: 40, loading: 'lazy' })
        : h('span', { className: 'hm-release-option__thumb', 'aria-hidden': 'true' }),
      h('span', { className: 'hm-release-option__text' },
        h('span', { className: 'hm-release-option__title body-medium' }, props.title),
        props.meta ? h('span', { className: 'hm-release-option__meta body-small' }, props.meta) : null));
  }
  function ReleaseList(props) {
    return h('div', Object.assign({}, omit(props, ['listId', 'label', 'message', 'source', 'className', 'children']),
      { className: cx('hm-release-list', props.className) }),
      props.message ? h('p', { className: 'hm-release-list__message body-small' }, props.message)
        : h('ul', { className: 'hm-release-list__options', role: 'listbox', id: props.listId, 'aria-label': props.label }, props.children),
      h('p', { className: 'hm-release-list__source body-small' }, props.source || 'Data from Discogs'));
  }
  function ChosenRelease(props) {
    return h('div', Object.assign({}, omit(props, ['title', 'meta', 'thumb', 'href', 'linkLabel', 'changeLabel', 'onChange', 'className']),
      { className: cx('hm-chosen-release', props.className) }),
      props.thumb ? h('img', { className: 'hm-release-option__thumb', src: props.thumb, alt: '', width: 40, height: 40 })
        : h('span', { className: 'hm-release-option__thumb', 'aria-hidden': 'true' }),
      h('span', { className: 'hm-release-option__text' },
        h('span', { className: 'hm-release-option__title body-medium' }, props.title),
        props.meta ? h('span', { className: 'hm-release-option__meta body-small' }, props.meta) : null,
        props.href ? h('a', { className: 'hm-chosen-release__link body-small', href: props.href, target: '_blank', rel: 'noopener' },
          props.linkLabel || 'On Discogs', h('span', { 'aria-hidden': 'true' }, ' ↗'), h('span', { className: 'hm-visually-hidden' }, ' (opens in a new tab)')) : null),
      h('button', { type: 'button', className: 'hm-chosen-release__change body-small', onClick: props.onChange }, props.changeLabel || 'Change'));
  }
  /* ListingNav (Figma `admin` → `listing nav`, decision 0199): the top of Edit listing. Back = Button secondary small
     with the leading chevron-left, a link to the Listings tab that holds the listing (label = the tab: "Drafts", "Live"…;
     screen readers hear "Back to Drafts"). `jumpTo` (Figma boolean `show jump to`, on) = a JumpTo next to it, gap small. */
  function ListingNav(props) {
    var back = props.back || {};
    return h('div', Object.assign({}, omit(props, ['back', 'jumpTo', 'className']), { className: cx('hm-listing-nav', props.className) }),
      h(Button, { href: back.href, hierarchy: 'secondary', size: 'small', leadingIcon: h(ChevronLeftIcon), 'aria-label': 'Back to ' + back.label }, back.label),
      props.jumpTo || null);
  }
  /* JumpTo (Figma `admin` → `listing nav` › jump to + `jump to menu`, decision 0199): a Button secondary small with the
     trailing chevron-down that opens a menu: a search field (WAI-ARIA combobox) over a listbox of ReleaseOption rows
     (thumb 40 · title · meta). The item on screen is `current` (title underlined) and is highlighted when the menu
     opens. Keyboard: arrows / Home / End move the highlight, Enter opens it, Escape closes and gives focus back to
     the button, Tab closes. Pointer: hover highlights, click opens; a click outside closes. `items` null = loading. */
  function foldText(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function JumpTo(props) {
    var id = useStableId(props.id);
    var os = React.useState(false), open = os[0], setOpen = os[1];
    var qs = React.useState(''), q = qs[0], setQ = qs[1];
    var as = React.useState(-1), active = as[0], setActive = as[1];
    var wrap = React.useRef(null), input = React.useRef(null);
    var buttonId = id + '-button', menuId = id + '-menu', listId = id + '-list';
    var words = foldText(q).split(/\s+/).filter(Boolean);
    var items = props.items || [];
    var list = items.filter(function (it) {
      var hs = foldText(it.search !== undefined ? it.search : [it.title, it.meta].join(' '));
      return words.every(function (w) { return hs.indexOf(w) >= 0; });
    });
    var currentAt = -1; list.forEach(function (it, i) { if (it.current && currentAt < 0) currentAt = i; });
    var cur = list.length ? Math.min(active < 0 ? Math.max(currentAt, 0) : active, list.length - 1) : -1;

    function close(refocus) {
      setOpen(false); setQ(''); setActive(-1);
      if (refocus) { var b = document.getElementById(buttonId); if (b) b.focus(); }
    }
    function toggle() {
      if (open) { close(false); return; }
      setOpen(true);
      if (props.onOpen) props.onOpen();
    }
    function go(it) {
      if (!it) return;
      close(false);
      if (props.onPick) props.onPick(it); else if (it.href) window.location.href = it.href;
    }
    React.useEffect(function () {
      if (!open) return;
      if (input.current) input.current.focus();
      function off(e) { if (wrap.current && !wrap.current.contains(e.target)) close(false); }
      document.addEventListener('mousedown', off);
      return function () { document.removeEventListener('mousedown', off); };
    }, [open]);
    // keep the highlighted row in view (the list scrolls past its max height)
    React.useEffect(function () {
      if (!open || cur < 0) return;
      var el = document.getElementById(listId + '-' + cur);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    }, [open, cur, props.items]);
    function onKeyDown(e) {
      var n = list.length;
      if (e.key === 'ArrowDown') { e.preventDefault(); if (n) setActive((cur + 1) % n); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) setActive((cur - 1 + n) % n); }
      else if (e.key === 'Home' && n) { e.preventDefault(); setActive(0); }
      else if (e.key === 'End' && n) { e.preventDefault(); setActive(n - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); go(list[cur]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(false);
    }
    var label = props.label || 'Jump to';
    var message = props.items === null || props.items === undefined ? (props.loadingMessage || 'Loading…')
      : !list.length ? (props.emptyMessage || 'No listings match.') : null;
    return h('div', { className: cx('hm-jump-to', props.className), ref: wrap },
      h(Button, { id: buttonId, hierarchy: 'secondary', size: 'small', trailingIcon: h(ChevronDownLargeIcon),
        'aria-haspopup': 'dialog', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': open ? menuId : undefined,
        onClick: toggle, onKeyDown: function (e) { if (e.key === 'Escape' && open) { e.preventDefault(); close(true); } } }, label),
      open ? h('div', { id: menuId, className: 'hm-jump-to__menu', role: 'dialog', 'aria-label': props.menuLabel || label },
        h('input', { ref: input, type: 'text', className: 'hm-jump-to__search body-medium', placeholder: props.placeholder || 'Search listings',
          'aria-label': props.placeholder || 'Search listings', role: 'combobox', 'aria-expanded': list.length ? 'true' : 'false',
          'aria-controls': listId, 'aria-autocomplete': 'list', autoComplete: 'off',
          'aria-activedescendant': cur >= 0 ? listId + '-' + cur : undefined,
          value: q, onChange: function (e) { setQ(e.target.value); setActive(0); }, onKeyDown: onKeyDown }),
        h('ul', { id: listId, role: 'listbox', className: 'hm-jump-to__options', 'aria-label': props.menuLabel || label, hidden: !list.length || undefined },
          list.map(function (it, i) {
            return h(ReleaseOption, { key: it.id, id: listId + '-' + i, title: it.title, meta: it.meta, thumb: it.thumb,
              highlighted: i === cur, current: !!it.current, 'aria-current': it.current ? 'page' : undefined,
              onMouseDown: function (e) { e.preventDefault(); }, onMouseEnter: function () { setActive(i); },
              onClick: function () { go(it); } });
          })),
        message ? h('p', { className: 'hm-jump-to__message body-small', role: 'status' }, message) : null) : null);
  }
  /* DiscogsLink (Figma BACKEND → Create › `discogs link`, decision 0150): the Discogs release a listing is matched to,
     opening in a new tab. Same grammar as the "On Discogs ↗" link of ChosenRelease: body/small, underlined,
     text colour inherited (text/strong). Screen readers also hear "(opens in a new tab)". */
  function DiscogsLink(props) {
    return h('a', Object.assign({}, omit(props, ['href', 'label', 'className']),
      { className: cx('hm-discogs-link body-small', props.className), href: props.href, target: '_blank', rel: 'noopener' }),
      props.label || 'On Discogs', h('span', { 'aria-hidden': 'true' }, ' \u2197'), h('span', { className: 'hm-visually-hidden' }, ' (opens in a new tab)'));
  }
  /* ── Admin Content (Figma BACKEND → Content, decision 0106) ──
     ContentGroupHead (`content group head`): heading label/medium + help body/small text/moderate, gap 4.
     ContentRow (`content row`, device desktop | mobile, one responsive markup): an <li>, admin row grammar: text (title
     body/medium · where body/small text/moderate · edited body/small · condition body/small, booleans `has edited`,
     `has condition`) + Edit (Button secondary small, a link). Padding 16 / 0, gap 16, bottom border divider/strong;
     mobile: stacked, gap 8.
     ContentEditorHead (`content editor head`): back link (body/small, underlined) · title row (h1 label-extra-large,
     the admin page title, + actions: View on shop secondary, Save primary; the actions hide on mobile, where the page
     puts them in an ActionBar) · where (body/small text/moderate). Gap 8, title row gap 16.
     LinkRow (`link row`, layout inline | stacked): Label + Link (two Inputs) + Remove; inline = label 160, link fills.
     SectionRow (`section row`): heading Input + text Input (text area) + Remove, gap 8. Also the steps of How trading works. */
  function ContentGroupHead(props) {
    var Tag = 'h' + (props.headingLevel || 2);
    return h('div', Object.assign({}, omit(props, ['heading', 'help', 'headingLevel', 'className']), { className: cx('hm-content-group-head', props.className) }),
      h(Tag, { className: 'label-medium', id: props.headingId }, props.heading),
      props.help ? h('p', { className: 'hm-content-group-head__help body-small' }, props.help) : null);
  }
  function ContentRow(props) {
    var name = typeof props.title === 'string' ? props.title : 'text';
    return h('li', Object.assign({}, omit(props, ['title', 'where', 'edited', 'condition', 'href', 'editLabel', 'className']), { className: cx('hm-content-row', props.className) }),
      h('div', { className: 'hm-content-row__text' },
        h('p', { className: 'body-medium' }, props.title),
        props.where ? h('p', { className: 'hm-content-row__where body-small' }, props.where) : null,
        props.edited ? h('p', { className: 'body-small' }, props.edited) : null,
        props.condition ? h('p', { className: 'body-small' }, props.condition) : null),
      h(Button, { hierarchy: 'secondary', size: 'small', href: props.href, 'aria-label': (props.editLabel || 'Edit') + ': ' + name }, props.editLabel || 'Edit'));
  }
  function ContentEditorHead(props) {
    return h('div', Object.assign({}, omit(props, ['backHref', 'backLabel', 'title', 'where', 'actions', 'className']), { className: cx('hm-content-editor-head', props.className) }),
      h('a', { className: 'hm-content-editor-head__back body-small', href: props.backHref }, '\u2190 ', props.backLabel || 'Content'),
      h('div', { className: 'hm-content-editor-head__title-row' },
        h('h1', { className: 'label-extra-large' }, props.title),
        props.actions ? h('div', { className: 'hm-content-editor-head__actions' }, props.actions) : null),
      props.where ? h('p', { className: 'hm-content-editor-head__where body-small' }, props.where) : null);
  }
  function LinkRow(props) {
    return h('div', Object.assign({}, omit(props, ['label', 'link', 'onRemove', 'removeLabel', 'layout', 'className']),
      { className: cx('hm-link-row', props.className), 'data-layout': props.layout || 'inline' }),
      h('div', { className: 'hm-link-row__label' }, props.label),
      h('div', { className: 'hm-link-row__link' }, props.link),
      props.onRemove ? h(Button, { hierarchy: 'secondary', size: 'small', type: 'button', onClick: props.onRemove }, props.removeLabel || 'Remove') : null);
  }
  function SectionRow(props) {
    return h('div', Object.assign({}, omit(props, ['heading', 'text', 'onRemove', 'removeLabel', 'className']), { className: cx('hm-section-row', props.className) }),
      props.heading, props.text,
      props.onRemove ? h('div', null, h(Button, { hierarchy: 'secondary', size: 'small', type: 'button', onClick: props.onRemove }, props.removeLabel || 'Remove')) : null);
  }
  /* ── ProgressBar (Figma COMPONENTS → admin → `progress bar`, decision 0091) ──
     Determinate bar: track surface/subtle, value action/primary/background/default, 4px high, square ends.
     value 0–100. role=progressbar + aria-valuenow; the visible status text stays next to it. */
  function ProgressBar(props) {
    var v = Math.max(0, Math.min(100, Math.round(Number(props.value) || 0)));
    return h('div', Object.assign({ role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': v },
      omit(props, ['value', 'className']), { className: cx('hm-progress-bar', props.className) }),
      h('div', { className: 'hm-progress-bar__value', style: { width: v + '%' } }));
  }
  /* ── AdminBar (Figma page `admin` → `admin bar`, device=desktop | mobile, decision 0089) ──
     One responsive markup. desktop: section Buttons (secondary small, state=active = the section you are on, 0045)
     · the signed-in email (body/small text/moderate) + Sign out.
     mobile (--mobile): Menu Button (secondary, bars icon, like the shop header) · title (label/medium),
     padding page-margin/mobile, bottom border divider/strong; the sections and Sign out live in the page's menu dialog
     (MenuLayer), opened by onMenuClick. No Create here since decision 0125: Create listing is an action
     of the Listings page (ListingsHead). */
  function AdminBar(props) {
    var items = props.items || [];
    return h('header', Object.assign({}, omit(props, ['items', 'title', 'email', 'onSignOut', 'signOutLabel',
      'onMenuClick', 'menuLabel', 'menuProps', 'navLabel', 'className']), { className: cx('hm-admin-bar', props.className) }),
      h('div', { className: 'hm-admin-bar__desktop' },
        h('nav', { className: 'hm-admin-bar__nav', 'aria-label': props.navLabel || 'Admin' },
          items.map(function (it) {
            return h(Button, { key: it.href, hierarchy: 'secondary', size: 'small', href: it.href, state: it.current ? 'active' : undefined }, it.label);
          })),
        h('div', { className: 'hm-admin-bar__account' },
          props.email ? h('span', { className: 'hm-admin-bar__email body-small' }, props.email) : null,
          props.onSignOut ? h(Button, { hierarchy: 'secondary', size: 'small', onClick: props.onSignOut }, props.signOutLabel || 'Sign out') : null)),
      h('div', { className: 'hm-admin-bar__mobile' },
        h(Button, Object.assign({ className: 'hm-admin-bar__menu', hierarchy: 'secondary', leadingIcon: h(HamburgerIcon),
          'aria-label': props.menuLabel || 'Menu', onClick: props.onMenuClick }, props.menuProps)),
        h('p', { className: 'hm-admin-bar__title label-medium' }, props.title || 'Store admin')));
  }
  /* ── ListingsHead (Figma BACKEND → Listings → `listings head`, device=desktop | mobile, decision 0125) ──
     The Listings page title (h1 label-extra-large, the `admin page title`) + Create listing (primary, a link);
     Bulk create removed (decision 0172). Desktop: one row, actions on the right, centred.
     Mobile (--mobile): the actions go under the title, gap 16 (the uppercase labels do not fit beside it at 343). */
  function ListingsHead(props) {
    return h('div', Object.assign({}, omit(props, ['title', 'createHref', 'createLabel', 'className']), { className: cx('hm-listings-head', props.className) }),
      h('h1', { className: 'hm-listings-head__title label-extra-large' }, props.title || 'Listings'),
      h('div', { className: 'hm-listings-head__actions' },
        props.createHref ? h(Button, { hierarchy: 'primary', href: props.createHref }, props.createLabel || 'Create listing') : null));
  }
  /* ── Stat (Figma BACKEND → Dashboard → `stat`, decision 0169) ──────────────
     One figure of the admin Dashboard: 1px divider on top, padding-top 12, gap 4; label (body/small, moderate),
     value (label/extra-large), optional note (body/small, moderate) and optional link (body/small, underlined).
     Figma booleans `note` / `link` = the props being set. */
  function Stat(props) {
    return h('div', Object.assign({}, omit(props, ['label', 'value', 'note', 'href', 'linkLabel', 'className']), { className: cx('hm-stat', props.className) }),
      h('p', { className: 'hm-stat__label body-small' }, props.label),
      h('p', { className: 'hm-stat__value label-extra-large' }, props.value),
      props.note ? h('p', { className: 'hm-stat__note body-small' }, props.note) : null,
      props.href ? h('a', { className: 'hm-stat__link body-small', href: props.href }, props.linkLabel || 'View') : null);
  }
  /* ── Crate photo (Figma BACKEND → Crate photo, decision 0200): admin → Take photo, a phone photo of a 7" record
     made into the Scanner's two crops. Page pieces, all body/small (12) unless said:
     CratePhotoHead (`crate photo head`): h1 label-extra-large + listing line (moderate), gap 4.
     SideSwitch (`side switch`): two secondary Buttons, Label A | Label B, the chosen one state=active, gap 8.
     CameraViewer (`camera viewer`): 3:4 on surface/base, the live feed (children) under an on-screen guide that is
       never in the photo: record edge 7" (strong, dashed 4 4), label crop 3.8" (strong-invert, dashed 4 4), the 4
       markers of the optional A4 sheet (strong); booleans guide / show status; status = a pill on surface/scrim
       (strong-invert, padding 4 8), 16 from the bottom. Geometry in mm of the portrait frame 202 × 270 (prototype).
     CropPreview (`crop preview`): square image slot on surface/media (children: the canvas) + caption (moderate), gap 8.
     TurnBar (`turn bar`): hint (moderate, fills) · angle (strong) · 90° · Reset (small secondary Buttons), gap 8, centred.
     CheckLine (`check line`, state done | warning): icon check-circle | warning-circle (24) + message, gap 8;
       warning = message moderate. */
  function CratePhotoHead(props) {
    return h('div', Object.assign({}, omit(props, ['title', 'listing', 'className']), { className: cx('hm-crate-head', props.className) }),
      h('h1', { className: 'label-extra-large' }, props.title || 'Take photo'),
      props.listing ? h('p', { className: 'hm-crate-head__listing body-small' }, props.listing) : null);
  }
  function SideSwitch(props) {
    var sides = props.sides || [['A', 'Label A'], ['B', 'Label B']];
    return h('div', Object.assign({ role: 'group', 'aria-label': props['aria-label'] || 'Side' }, omit(props, ['value', 'onChange', 'sides', 'className', 'aria-label']),
      { className: cx('hm-side-switch', props.className) }),
      sides.map(function (s) {
        var on = props.value === s[0];
        return h(Button, { key: s[0], hierarchy: 'secondary', size: 'medium', state: on ? 'active' : undefined, 'aria-current': on ? 'true' : undefined,
          'aria-pressed': on, onClick: function () { if (!on && props.onChange) props.onChange(s[0]); } }, s[1]);
      }));
  }
  var CRATE_FRAME = { w: 202, h: 270 };   // mm seen by the 3:4 viewer, centred on the sheet
  function CameraViewer(props) {
    var guide = props.guide !== false, showStatus = props.showStatus !== false && props.status;
    var m = [[-80, -120], [80, -120], [80, 120], [-80, 120]];
    return h('div', Object.assign({}, omit(props, ['status', 'showStatus', 'guide', 'children', 'className']), { className: cx('hm-camera-viewer', props.className) }),
      h('div', { className: 'hm-camera-viewer__feed' }, props.children),
      guide ? h('svg', { className: 'hm-camera-viewer__guide', viewBox: (-CRATE_FRAME.w / 2) + ' ' + (-CRATE_FRAME.h / 2) + ' ' + CRATE_FRAME.w + ' ' + CRATE_FRAME.h, 'aria-hidden': 'true' },
        h('circle', { className: 'hm-camera-viewer__edge', r: 87.5 }),
        h('rect', { className: 'hm-camera-viewer__label', x: -48.26, y: -48.26, width: 96.52, height: 96.52 }),
        m.map(function (p, i) { return h('rect', { key: i, className: 'hm-camera-viewer__marker', x: p[0] - 3.5, y: p[1] - 3.5, width: 7, height: 7 }); })) : null,
      showStatus ? h('p', { className: 'hm-camera-viewer__status body-small', role: 'status' }, props.status) : null);
  }
  function CropPreview(props) {
    return h('figure', Object.assign({}, omit(props, ['caption', 'children', 'className']), { className: cx('hm-crop-preview', props.className) }),
      h('div', { className: 'hm-crop-preview__image' }, props.children),
      h('figcaption', { className: 'hm-crop-preview__caption body-small' }, props.caption));
  }
  function TurnBar(props) {
    return h('div', Object.assign({}, omit(props, ['hint', 'angle', 'onTurn', 'onReset', 'turnLabel', 'resetLabel', 'disabled', 'className']), { className: cx('hm-turn-bar', props.className) }),
      h('p', { className: 'hm-turn-bar__hint body-small' }, props.hint || 'Drag a photo to turn'),
      h('p', { className: 'hm-turn-bar__angle body-small', 'aria-live': 'polite' }, props.angle),
      h(Button, { hierarchy: 'secondary', size: 'small', disabled: props.disabled, onClick: props.onTurn, 'aria-label': 'Turn 90° clockwise' }, props.turnLabel || '90°'),
      h(Button, { hierarchy: 'secondary', size: 'small', disabled: props.disabled, onClick: props.onReset }, props.resetLabel || 'Reset'));
  }
  function CheckLine(props) {
    var state = props.state === 'warning' ? 'warning' : 'done';
    return h('div', Object.assign({}, omit(props, ['state', 'children', 'className']), { className: cx('hm-check-line', props.className), 'data-state': state }),
      h('span', { className: 'hm-check-line__icon', 'aria-hidden': 'true' }, icon(state === 'warning' ? 'icon-warning-circle' : 'icon-check-circle')),
      h('p', { className: 'hm-check-line__message body-small' }, h('span', { className: 'hm-visually-hidden' }, state === 'warning' ? 'Note: ' : 'Done: '), props.children));
  }
  /* ── Create bargain capture (Figma BACKEND → Crate photo, decision 0204): one record = side A, side B, one check.
     CaptureSlot (`capture slot`, state now | taken | next | skipped): 40 thumb + side (label-extra-small, strong) over
       state (body/small, moderate), gap 8, centred. now = thumb outlined icon/strong; next | skipped = thumb dashed
       4 4 action/secondary/border/default; taken = the photo (children) on surface/media. With onClick (taken: retake)
       it is a <button>.
     CaptureProgress (`capture progress`): the two slots in a row (gap 24) + note (body/small, moderate, boolean show note), gap 8.
     LabelReview (`label review`): a CropPreview (caption = side · angle; children: the canvas) + 90° and Retake
       (small secondary Buttons, gap 8), gap 8. */
  var CAPTURE_STATE = { now: 'Now', taken: 'Taken, tap to retake', next: 'Next', skipped: 'Skipped' };
  function CaptureSlot(props) {
    var state = CAPTURE_STATE[props.state] ? props.state : 'next';
    var tag = props.onClick ? 'button' : 'div';
    return h(tag, Object.assign(props.onClick ? { type: 'button' } : {}, omit(props, ['state', 'side', 'stateText', 'children', 'className']),
      { className: cx('hm-capture-slot', props.className), 'data-state': state, 'aria-current': state === 'now' ? 'step' : undefined }),
      h('span', { className: 'hm-capture-slot__thumb', 'aria-hidden': 'true' }, state === 'taken' ? props.children : null),
      h('span', { className: 'hm-capture-slot__text' },
        h('span', { className: 'hm-capture-slot__side label-extra-small' }, props.side),
        h('span', { className: 'hm-capture-slot__state body-small' }, props.stateText || CAPTURE_STATE[state])));
  }
  function CaptureProgress(props) {
    return h('div', Object.assign({}, omit(props, ['note', 'children', 'className']), { className: cx('hm-capture-progress', props.className) }),
      h('div', { className: 'hm-capture-progress__slots' }, props.children),
      props.note ? h('p', { className: 'hm-capture-progress__note body-small', role: 'status' }, props.note) : null);
  }
  function LabelReview(props) {
    return h('div', Object.assign({}, omit(props, ['caption', 'onTurn', 'onRetake', 'disabled', 'children', 'className']), { className: cx('hm-label-review', props.className) }),
      h(CropPreview, { caption: props.caption }, props.children),
      h('div', { className: 'hm-label-review__actions' },
        h(Button, { hierarchy: 'secondary', size: 'small', disabled: props.disabled, onClick: props.onTurn, 'aria-label': 'Turn 90° clockwise' }, '90°'),
        h(Button, { hierarchy: 'secondary', size: 'small', disabled: props.disabled, onClick: props.onRetake }, 'Retake')));
  }
  /* ── ListingsFilter (Figma BACKEND → Listings → `listings filter`, device=desktop | mobile, decision 0128) ──
     The status tabs of the Listings page (Live · Drafts · Sold · Archived, a <Tabs>) + the search field that filters
     the rows (an <Input variant="search">). Desktop: one row, tabs left, search 280 right, centred, gap 16.
     Mobile (--mobile): the tabs (they scroll sideways) then the search full width, gap 16. */
  /* Figma boolean `option` (decision 0335): one Checkbox between the tabs and the search (mobile: under the search),
     Live's "Show sold out". */
  function ListingsFilter(props) {
    return h('div', Object.assign({}, omit(props, ['tabs', 'option', 'search', 'className']), { className: cx('hm-listings-filter', props.className) }),
      h('div', { className: 'hm-listings-filter__tabs' }, props.tabs),
      props.option ? h('div', { className: 'hm-listings-filter__option' }, props.option) : null,
      props.search ? h('div', { className: 'hm-listings-filter__search' }, props.search) : null);
  }
  /* ── Thumbnail (Figma `product image` (page `media`) at 40 × 40, decision 0123) ──
     The record's photo in an admin list (ListingRow, the Listings table). Decorative: the row's title names the record,
     so alt is empty and the box is hidden from screen readers. No photo → the empty square (surface/media). */
  function Thumbnail(props) {
    return h('span', Object.assign({}, omit(props, ['src', 'srcSet', 'sizes', 'alt', 'className']), { className: cx('hm-thumbnail', props.className), 'aria-hidden': props.alt ? undefined : 'true' }),
      props.src ? h('img', { src: props.src, srcSet: props.srcSet, sizes: props.srcSet ? props.sizes || '40px' : undefined, alt: props.alt || '',
        width: 40, height: 40, loading: 'lazy', decoding: 'async' }) : null);
  }
  /* ── MediaStatus (Figma BACKEND → Scanner → `media status`, decisions 0144, 0196, 0217) ──
     A status chip: what a listing has, at a glance, in the Scanner's three colours. state none = surface/alert (red,
     nothing there), partial = surface/warning (orange, started, not finished), some = surface/success (green, done).
     kind images / clips = icon (16) + the count; grading / price = text only (price adds "€"). body/extra small.
     The text always shows (colour is never the only cue, 1.4.1); `note` says what is missing (tooltip + screen reader).
     kind presence (decision 0371): icon only, is the information there or not: some = tick, none = x (the shape is the
     cue besides the colour, 1.4.1); `label` + `note` name it for screen readers. */
  var MEDIA_ICON = { images: 'icon-image', clips: 'icon-waveform' };
  function MediaStatus(props) {
    var kind = props.kind || 'images', state = props.state || 'some';
    var ic = kind === 'presence' ? (state === 'none' ? 'icon-x-thin' : 'icon-tick-large-thin') : MEDIA_ICON[kind];
    return h('span', Object.assign({}, omit(props, ['kind', 'state', 'note', 'label', 'children', 'className']), {
        className: cx('hm-media-status body-extra-small', props.className), 'data-kind': kind, 'data-state': state, title: props.note || undefined }),
      ic ? h('span', { className: 'hm-media-status__icon', 'aria-hidden': 'true' }, icon(ic)) : null,
      kind === 'price' ? h('span', { 'aria-hidden': 'true' }, '€') : null,
      kind === 'presence' ? null : h('span', { 'aria-hidden': props.label ? 'true' : undefined }, props.children),
      props.label ? h('span', { className: 'hm-visually-hidden' }, props.label + (props.note ? ': ' + props.note : '')) : null);
  }
  /* ── ListingRow (Figma page `admin` → `listing row`, decision 0089) ──
     One row of an admin list on mobile (Listings, Attributes), in place of the table row. Same admin row grammar:
     select (a Checkbox, label hidden) · text (title link body/small underlined, meta body/small text/moderate, gap 4)
     · price (body/small, right). Padding 16 top/bottom, gap 16, bottom border divider/strong. */
  function ListingRow(props) {
    return h(props.as || 'li', Object.assign({}, omit(props, ['as', 'handle', 'select', 'image', 'title', 'href', 'meta', 'price', 'status', 'className']), { className: cx('hm-listing-row', props.className) }),
      props.handle || null,   // Figma boolean `handle` (decision 0129): a DragHandle, first
      props.select ? h('div', { className: 'hm-listing-row__select' }, props.select) : null,
      // Figma boolean `show thumbnail` (decision 0123): an `image` object, even without src (= the empty square)
      props.image ? h(Thumbnail, Object.assign({ className: 'hm-listing-row__thumb' }, props.image)) : null,
      h('div', { className: 'hm-listing-row__text' },
        h('a', { className: 'hm-listing-row__title body-small', href: props.href }, props.title),
        props.meta ? h('p', { className: 'hm-listing-row__meta body-small' }, props.meta) : null,
        // Figma boolean `show status` (decision 0217): MediaStatus chips (photos, samples, grading)
        props.status ? h('div', { className: 'hm-listing-row__status' }, props.status) : null),
      props.price ? h('p', { className: 'hm-listing-row__price body-small' }, props.price) : null);
  }
  /* ── OfferRow (Figma BACKEND → Offers → `offer row`, device=desktop | mobile, state=new | decided; decision 0158) ──
     One offer in admin → Offers. record = a ListingRow (price = the offer) without its own padding and border ·
     buyer (body/small: who and where, the note, the date in text/moderate, gap 4) · new: `actions` (Accept / Decline
     Buttons, gap 8) · decided: `status` (body/small, 195 wide). Padding 16 top/bottom, gap 16, bottom border
     divider/strong. desktop: in a row, record 400; mobile: stacked. Booleans: `show note` (on). */
  function OfferRow(props) {
    var r = props.record || {};
    return h('li', Object.assign({}, omit(props, ['record', 'buyer', 'note', 'date', 'actions', 'status', 'className']), { className: cx('hm-offer-row', props.className) }),
      h(ListingRow, { as: 'div', className: 'hm-offer-row__record', image: r.image, title: r.title, href: r.href, meta: r.meta, price: r.price }),
      h('div', { className: 'hm-offer-row__buyer body-small' },
        h('p', null, props.buyer),
        props.note ? h('p', { className: 'hm-offer-row__note' }, props.note) : null,
        props.date ? h('p', { className: 'hm-offer-row__date' }, props.date) : null),
      props.actions ? h('div', { className: 'hm-offer-row__actions' }, props.actions)
        : props.status ? h('p', { className: 'hm-offer-row__status body-small' }, props.status) : null);
  }
  /* ── ActionBar (Figma page `admin` → `action bar`, decision 0089) ──
     The ActionPanel buttons of a form on mobile, in a bar that stays at the bottom of the viewport (position: sticky,
     so at the end of the page it sits in its place and covers nothing). Fill surface/base, top border divider/strong,
     padding medium-small, buttons side by side, gap 8. `children` = the Buttons (primary first); `status` = an optional
     line above them (the save result: it must be visible where the button was pressed). */
  function ActionBar(props) {
    return h('div', Object.assign({}, omit(props, ['className', 'children', 'status']), { className: cx('hm-action-bar', props.className) }),
      props.status ? h('div', { className: 'hm-action-bar__status' }, props.status) : null,
      h('div', { className: 'hm-action-bar__actions' }, props.children));
  }
  /* ── OrderBlock (Figma page `Orders` (BACKEND) → `order block`, decision 0100) ──
     One block of the admin order page: title (label/medium) · body (body/small, line breaks kept: an address, the
     totals) · an optional action (a Button, hug). Vertical, gap 8. Booleans: `action` (on). */
  function OrderBlock(props) {
    return h('section', Object.assign({}, omit(props, ['title', 'children', 'action', 'className']), { className: cx('hm-order-block', props.className) }),
      h('h2', { className: 'hm-order-block__title label-medium' }, props.title),
      h('p', { className: 'hm-order-block__body body-small' }, props.children),
      props.action ? h('div', { className: 'hm-order-block__action' }, props.action) : null);
  }
  function Step(props) {
    return h('li', Object.assign({}, omit(props, ['number', 'title', 'className', 'children']), { className: cx('hm-step', props.className) }),
      h('span', { className: 'hm-step__number label-large', 'aria-hidden': 'true' }, props.number),
      h('div', { className: 'hm-step__text' },
        h('h3', { className: 'hm-step__title body-large' }, props.title),
        h('p', { className: 'hm-step__body body-small' }, props.children)));
  }

  /* ── ActionPanel ────────────────────────────────────────────────────────
     Figma: page `listing form` → `action panel` (2026-11-10): surface/subtle, padding 16, a column of Buttons that fill
     it, gap 8 (Create: Publish now · Save draft · Preview). Children = the Buttons. */
  function ActionPanel(props) {
    return h('div', Object.assign({}, omit(props, ['className', 'children']), { className: cx('hm-action-panel', props.className) }), props.children);
  }

  /* ── ListingStatus ──────────────────────────────────────────────────────
     Figma: page `listing form` → `listing status` (2369:23575, decision 0118): the state of a listing at a glance, at the
     top of the Create/Edit side column (mobile: under the page title). Vertical, gap 4: status (label/large, text/strong)
     · details (body/small, text/moderate: when + SKU) · `unsaved` (an `alert`, block: alert colours, Gio 2026-11-18) · `shop update`
     (body/small, text/moderate). Booleans on in Figma; here a line shows when its prop is given. A live region: a screen
     reader hears the status change after a save. */
  function ListingStatus(props) {
    return h('div', Object.assign({ role: 'status' }, omit(props, ['status', 'details', 'unsaved', 'shopUpdate', 'className']), { className: cx('hm-listing-status', props.className) }),
      h('p', { className: 'hm-listing-status__status label-large' }, props.status),
      props.details ? h('p', { className: 'hm-listing-status__details body-small' }, props.details) : null,
      props.unsaved ? h(Alert, { className: 'hm-listing-status__unsaved' }, props.unsaved === true ? 'Unsaved changes' : props.unsaved) : null,
      props.shopUpdate ? h('p', { className: 'hm-listing-status__shop body-small' }, props.shopUpdate === true ? 'The shop updates in about 2 minutes.' : props.shopUpdate) : null);
  }

  /* ── ListingLine ────────────────────────────────────────────────────────
     Figma: page `listing form` → `listing line` (2026-11-10): one track line of a listing and its sample.
     `fields` = 8-column grid, gap 8 × 16. removable=false (line 1): artist 4 + title 4. removable=true (line 2+,
     here: onRemove given): artist 3 + title 4 + remove × in column 8. Row 2: "Different spelling" under the artist,
     "Artist name on label" (`artist on label`) under the title. Then the sample (gap 8): a FileList or a DropZone
     (decision 0022: one sample per line). The fields are slots: the page owns their state. */
  function ListingLine(props) {
    var removable = !!props.onRemove;
    function cell(name, node) { return node ? h('div', { className: 'hm-listing-line__' + name }, node) : null; }
    var hasMarker = props.marker !== undefined && props.marker !== null && props.marker !== false;
    return h('div', Object.assign({}, omit(props, ['artist', 'title', 'spelling', 'credit', 'onRemove', 'removeLabel', 'marker', 'className', 'children']), {
      className: cx('hm-listing-line', props.className), 'data-removable': removable ? 'true' : 'false'
    }),
      // Figma `listing line` boolean `number` (Gio 2026-11-17): a Marker with the line number before the fields, gap 0
      hasMarker ? h(Marker, null, props.marker) : null,
      h('div', { className: 'hm-listing-line__body' },
        h('div', { className: 'hm-listing-line__fields' },
          cell('artist', props.artist),
          cell('title', props.title),
          removable ? h('div', { className: 'hm-listing-line__remove' },
            h(IconButton, { icon: h(CloseIcon), 'aria-label': props.removeLabel || 'Remove line', onClick: props.onRemove })) : null,
          cell('spelling', props.spelling),
          cell('credit', props.credit)),
        props.children ? h('div', { className: 'hm-listing-line__sample' }, props.children) : null));
  }

  /* ── Marker (Figma page `listing form` → `marker`, Gio 2026-11-17) ──
     A circle that draws the eye to a block of the listing form: the line number in ListingLine, "€€" in PriceFields.
     48 × 48, border 1 border-divider/strong, body/extra-large text/strong, centred. Decorative (aria-hidden): the
     fields next to it carry their own labels. Sits 0 from the fields (wanted). */
  function Marker(props) {
    return h('span', Object.assign({ 'aria-hidden': 'true' }, omit(props, ['className', 'children']), { className: cx('hm-marker body-extra-large', props.className) }), props.children);
  }
  /* ── PriceFields (Figma page `Create` → `price fields`, device=desktop | mobile, Gio 2026-11-17) ──
     Marker ("€€") + Sale type + Price. desktop: an 8-column grid gap 16, each field 2 columns; mobile: stacked, gap 16.
     price=offers (decision 0158): a note (body-small, text/strong) instead of Price, 6 columns, centred on the select.
     Figma boolean `paid` (decision 0206): a third field after Price (or after the note, which then takes 4 columns). */
  function PriceFields(props) {
    return h('div', Object.assign({}, omit(props, ['marker', 'saleType', 'price', 'note', 'paid', 'bargain', 'className']), { className: cx('hm-price-fields', props.className, props.note && props.paid ? 'hm-price-fields--note-paid' : null) }),
      h(Marker, null, props.marker === undefined ? '€€' : props.marker),
      h('div', { className: 'hm-price-fields__row' },
        props.saleType ? h('div', { className: 'hm-price-fields__field' }, props.saleType) : null,
        props.note ? h('p', { className: 'hm-price-fields__note body-small' }, props.note)
          : props.price ? h('div', { className: 'hm-price-fields__field' }, props.price) : null,
        props.paid ? h('div', { className: 'hm-price-fields__field' }, props.paid) : null,
        // Figma boolean `bargain crate` (decision 0201): the Checkbox on a row of its own, under the fields
        props.bargain ? h('div', { className: 'hm-price-fields__bargain' }, props.bargain) : null));
  }

  /* ── Checkbox ───────────────────────────────────────────────────────────
     Figma: page `controls` → `checkbox` (state default | active). A native checkbox (0018): the input is visually
     hidden and drives the drawn box (icon/icon-square ↔ icon/icon-square-tick); the label is clickable.
     state=active = checked. Focus: browser ring on the box (no focus token yet, design/open.md). */
  function SquareIcon() { return icon('icon-square'); }
  function SquareTickIcon() { return icon('icon-square-tick'); }
  function SquareMinusIcon() { return icon('icon-square-minus'); }   // (2026-11-10, checkbox state=indeterminate)
  /* state=indeterminate (Figma 2026-11-10): `indeterminate` sets the native property (no HTML attribute exists), so
     screen readers announce "mixed". label=false (Figma boolean `label`): `hideLabel` keeps the label for assistive
     tech but hides it, e.g. "Select <record>" on a table row. */
  function Checkbox(props) {
    var ref = React.useRef(null);
    var checked = props.checked !== undefined ? !!props.checked : props.state === 'active';
    var indeterminate = props.indeterminate !== undefined ? !!props.indeterminate : props.state === 'indeterminate';
    React.useEffect(function () { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
    var attrs = Object.assign({ type: 'checkbox', className: 'hm-checkbox__control', ref: ref },
      omit(props, ['label', 'state', 'className', 'style', 'children', 'indeterminate', 'hideLabel']));
    if (props.checked === undefined && props.state) { attrs.checked = checked; attrs.readOnly = true; }
    if (indeterminate) attrs['data-indeterminate'] = '';      // server render: the box shows the minus before hydration
    return h('label', { className: cx('hm-checkbox', props.hideLabel && 'hm-checkbox--hide-label', props.className), style: props.style },
      h('input', attrs),
      h('span', { className: 'hm-checkbox__box', 'aria-hidden': 'true' }, h(SquareIcon), h(SquareTickIcon), h(SquareMinusIcon)),
      h('span', { className: 'hm-checkbox__label body-medium' }, props.label || props.children));
  }

  /* ── Toggle (Figma: page `controls` → `toggle`, state off | on, boolean `label`; decision 0298) ──
     An on / off setting that applies at once. A native checkbox with role="switch": the track and knob are drawn
     by CSS from :checked. Every prop not listed goes to the <input>. */
  function Toggle(props) {
    var attrs = Object.assign({ type: 'checkbox', role: 'switch', className: 'hm-toggle__control' },
      omit(props, ['label', 'state', 'className', 'style', 'children', 'hideLabel']));
    if (props.checked === undefined && props.state) { attrs.checked = props.state === 'on'; attrs.readOnly = true; }
    return h('label', { className: cx('hm-toggle', props.hideLabel && 'hm-toggle--hide-label', props.className), style: props.style },
      h('input', attrs),
      h('span', { className: 'hm-toggle__track', 'aria-hidden': 'true' }, h('span', { className: 'hm-toggle__knob' })),
      h('span', { className: 'hm-toggle__label body-medium' }, props.label || props.children));
  }

  /* ── Dialog ────────────────────────────────────────────────────────────
     Figma: page `dialog` → `dialog` (2026-11-10): surface/base (opaque white in every mode), 1px border-divider-strong,
     padding 16, gap 24; content = title (label/large, uppercase) + body (body/medium), gap 8; actions right-aligned,
     gap 8: secondary Cancel + primary confirm. Backdrop = surface/scrim.
     Native <dialog> opened with showModal(): focus is trapped, Esc cancels, focus returns to the opener on close.
     Admin: before every bulk action (decision 0025); initial focus on Cancel. */
  function Dialog(props) {
    var ref = React.useRef(null);
    var titleId = useId(), bodyId = useId();
    React.useEffect(function () {
      var d = ref.current; if (!d) return;
      if (props.open && !d.open) {
        if (d.showModal) d.showModal(); else d.setAttribute('open', '');
        var cancel = d.querySelector('[data-dialog-cancel]'); if (cancel) cancel.focus();
      } else if (!props.open && d.open) d.close();
    }, [props.open]);
    function onCancel(e) { e.preventDefault(); if (props.onCancel) props.onCancel(); }   // Esc
    return h('dialog', Object.assign({ ref: ref, className: cx('hm-dialog', props.className), 'aria-labelledby': titleId,
      'aria-describedby': bodyId, onCancel: onCancel }, omit(props, ['open', 'title', 'children', 'className', 'onCancel',
      'onConfirm', 'cancelLabel', 'confirmLabel', 'busy', 'choices', 'field'])),
      h('div', { className: 'hm-dialog__content' },
        h('h2', { id: titleId, className: 'hm-dialog__title label-large' }, props.title),
        h('div', { id: bodyId, className: 'hm-dialog__body body-medium' }, props.children),
        props.field ? h('div', { className: 'hm-dialog__field' }, props.field) : null,
        props.choices ? h('div', { className: 'hm-dialog__choices' }, props.choices) : null),
      h('div', { className: 'hm-dialog__actions' },
        h(Button, { hierarchy: 'secondary', type: 'button', 'data-dialog-cancel': '', onClick: props.onCancel }, props.cancelLabel || 'Cancel'),
        h(Button, { hierarchy: 'primary', type: 'button', onClick: props.busy ? undefined : props.onConfirm, 'aria-busy': props.busy ? 'true' : undefined },
          props.confirmLabel)));
  }

  /* ── Drawer ────────────────────────────────────────────────────────────
     Figma: page `dialog` → `drawer` (device=desktop | mobile; decision 0243): a panel on the right edge to change
     something without leaving the page behind it. desktop: 480 wide, full height, 1px border-divider-strong on the
     left; mobile: the whole screen. surface/base, backdrop surface/scrim. head = title (label/large, uppercase) +
     `icon button` close, padding 16, bottom border divider/strong; body = padding 16, scrolls.
     Native <dialog> opened with showModal() while mounted: focus is trapped, Esc and a click on the backdrop close,
     focus returns to the opener. Mount it to open, unmount it to close.
     docked (decision 0264): the panel stands beside the page instead of over it. Not modal (show()): no backdrop,
     the page stays usable and is pushed left by the panel's width (body[data-drawer-docked], components.css), so
     nothing fixed to the viewport is covered. Esc closes, focus returns to the opener. Read once, at mount. */
  function Drawer(props) {
    var ref = React.useRef(null), titleId = useId(), docked = React.useRef(!!props.docked).current;
    React.useLayoutEffect(function () {   // layout: it closes before React removes it, so the focus goes back to the opener
      var d = ref.current; if (!d) return;
      if (!docked) {
        if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
        return function () { if (d.open && d.close) d.close(); };
      }
      var opener = document.activeElement;
      if (!d.open) { if (d.show) d.show(); else d.setAttribute('open', ''); }
      document.body.setAttribute('data-drawer-docked', '');
      function key(e) { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); } }
      document.addEventListener('keydown', key);
      return function () {
        document.removeEventListener('keydown', key);
        document.body.removeAttribute('data-drawer-docked');
        var inside = d.contains(document.activeElement);
        if (d.open && d.close) d.close();
        if (inside && opener && opener.focus && document.contains(opener)) opener.focus();
      };
    }, []);
    var onCloseRef = React.useRef(props.onClose); onCloseRef.current = props.onClose;
    function close() { if (onCloseRef.current) onCloseRef.current(); }
    return h('dialog', Object.assign({ ref: ref, className: cx('hm-drawer', props.className), 'aria-labelledby': titleId, 'data-docked': docked ? '' : undefined,
      onCancel: function (e) { e.preventDefault(); close(); },
      onClick: function (e) { if (!docked && e.target === ref.current) close(); } }, omit(props, ['title', 'children', 'className', 'onClose', 'closeLabel', 'docked'])),
      h('div', { className: 'hm-drawer__head' },
        h('h2', { id: titleId, className: 'hm-dialog__title label-large' }, props.title),
        h(IconButton, { icon: h(CloseIcon), 'aria-label': props.closeLabel || 'Close', onClick: close })),
      h('div', { className: 'hm-drawer__body' }, props.children));
  }

  /* ── NewsletterDialog ───────────────────────────────────────────────────
     Figma: page `dialog` → `newsletter dialog` (2026-11-18, decision 0121): the Dialog shell (surface/base, 1px
     divider/strong, padding 16, gap 24) with a head row (title label/large uppercase + `icon button` close, icon-x),
     a body line (body/medium) and the signup form (children: a FooterNewsletter with the label hidden). No Cancel /
     confirm: the form's Subscribe is the action, the close button (and Esc, and a click on the backdrop) closes it.
     Static: rendered closed; the page script opens it (showModal) from any link or button that points to the
     newsletter, and returns focus to it on close. */
  function NewsletterDialog(props) {
    var base = props.id || 'hm-newsletter-dialog';
    return h('dialog', Object.assign({}, omit(props, ['title', 'body', 'closeLabel', 'children', 'className']), {
      id: base, className: cx('hm-dialog hm-newsletter-dialog', props.className), 'aria-labelledby': base + '-title', 'aria-describedby': base + '-body' }),
      h('div', { className: 'hm-dialog__content' },
        h('div', { className: 'hm-newsletter-dialog__head' },
          h('h2', { id: base + '-title', className: 'hm-dialog__title label-large' }, props.title || 'Get new records first'),
          h(IconButton, { className: 'hm-newsletter-dialog__close', icon: h(CloseIcon), 'aria-label': props.closeLabel || 'Close', 'data-dialog-close': '' })),
        h('p', { id: base + '-body', className: 'hm-dialog__body body-medium' }, props.body || 'Stay tuned. I\u2019ll write to you when new records go up.')),
      props.children);
  }

  /* ── Toast / ToastRegion ────────────────────────────────────────────────
     Figma: page `toast` → `toast` (2177:439; props message, action, dismiss). Decision 0049: a toast confirms a done
     action whose result left the view (Undo) or brings off-screen news; never an error. One look, no types.
     Toast is presentational. ToastRegion is the one place toasts appear: fixed at the bottom of the viewport, with a
     visually hidden live region (role=status) that exists at load and a <template> of the toast; the behaviour
     (show, replace, 6 s timeout with pause, Esc, focus return) is packages/ui/toast.js, the same file in the shop
     (no framework) and the admin. */
  function Toast(props) {
    var showAction = props.actionLabel !== undefined && props.actionLabel !== null && props.actionLabel !== false;
    var showDismiss = props.dismiss !== false;
    return h('div', Object.assign({ className: cx('hm-toast', props.className) },
      omit(props, ['message', 'actionLabel', 'onAction', 'dismiss', 'onDismiss', 'dismissLabel', 'className'])),
      h('p', { className: 'hm-toast__message body-medium', 'data-toast-message': '' }, props.message),
      showAction ? h(Button, { hierarchy: 'secondary', size: 'small', className: 'hm-toast__action', 'data-toast-action': '',
        onClick: props.onAction }, props.actionLabel) : null,
      showDismiss ? h(IconButton, { className: 'hm-toast__dismiss', 'data-toast-dismiss': '', icon: h(CloseIcon),
        'aria-label': props.dismissLabel || 'Dismiss', onClick: props.onDismiss }) : null);
  }
  function ToastRegion(props) {
    return h('section', Object.assign({ className: cx('hm-toast-region', props.className), 'aria-label': props['aria-label'] || 'Notifications',
      'data-toast-region': '' }, omit(props, ['className', 'aria-label'])),
      h('p', { className: 'hm-visually-hidden', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', 'data-toast-announcer': '' }),
      h('div', { className: 'hm-toast-region__slot', 'data-toast-slot': '' }),
      h('template', { 'data-toast-template': '' }, h(Toast, { message: '', actionLabel: 'Undo' })));
  }

  /* ── Radio / RadioGroup ─────────────────────────────────────────────────
     Figma: page `controls` → `radio` (Gio, 2026-11-10; state default | active, boolean `label`). Same anatomy as the
     checkbox: a 24px control (icon/icon-radio-empty ↔ icon/icon-radio-dot, 18px, centred), gap 8, label body/medium
     text/strong. Native radio (0018): the input is visually hidden over the control; arrow keys move between the
     radios of a group (browser behaviour). RadioGroup = <fieldset> + <legend>, gap 8 (Figma: dialog `choices`). */
  function RadioEmptyIcon() { return icon('icon-radio-empty'); }   // (18)
  function RadioDotIcon() { return icon('icon-radio-dot'); }   // (18)
  var RadioGroupContext = React.createContext(null);
  function Radio(props) {
    var g = React.useContext(RadioGroupContext);
    var attrs = Object.assign({ type: 'radio', className: 'hm-radio__control' },
      omit(props, ['label', 'state', 'className', 'style', 'children', 'hideLabel']));
    if (g) {
      attrs.name = g.name;
      if (g.value !== undefined) attrs.checked = g.value === props.value;
      attrs.onChange = function (e) { if (g.onValueChange) g.onValueChange(props.value); if (props.onChange) props.onChange(e); };
    } else if (props.checked === undefined && props.state) { attrs.checked = props.state === 'active'; attrs.readOnly = true; }
    return h('label', { className: cx('hm-radio', props.hideLabel && 'hm-radio--hide-label', props.className), style: props.style },
      h('input', attrs),
      h('span', { className: 'hm-radio__box', 'aria-hidden': 'true' }, h(RadioEmptyIcon), h(RadioDotIcon)),
      h('span', { className: 'hm-radio__label body-medium' }, props.label || props.children));
  }
  function RadioGroup(props) {
    var autoName = useId();
    return h(RadioGroupContext.Provider, { value: { name: props.name || autoName, value: props.value, onValueChange: props.onValueChange } },
      h('fieldset', Object.assign({ className: cx('hm-radio-group', props.className) },
        omit(props, ['name', 'value', 'onValueChange', 'legend', 'hideLegend', 'children', 'className'])),
        props.legend ? h('legend', { className: cx('hm-radio-group__legend body-medium', props.hideLegend && 'hm-visually-hidden') }, props.legend) : null,
        props.children));
  }

  /* ── Filter / FilterBlock / Filters ────────────────────────────────────
     Figma: page `filters` (Gio's sketch, cleaned 2026-11-10). `filter`: content label | tag × state default | active,
     box 16 (icon/icon-square ↔ icon/icon-square-tick), gap 8, label body/small text/strong, `count` body/small
     text/moderate. `filter block`: heading label/extra small, gap 16, options gap 8. `filters`: blocks gap 24,
     padding 0 8. Shop PLP: all options content=label (Gio). A filter is a native checkbox (0018); a block is a
     <fieldset> with the heading as <legend>. Logic lives in the page: OR inside a block, AND between blocks. */
  function Filter(props) {
    var content = props.content || 'label';
    var attrs = Object.assign({ type: 'checkbox', className: 'hm-filter__control' },
      omit(props, ['label', 'count', 'content', 'state', 'className', 'style', 'children']));
    if (props.checked === undefined && props.state) { attrs.checked = props.state === 'active'; attrs.readOnly = true; }
    var label = props.label !== undefined ? props.label : props.children;
    var hasCount = props.count !== undefined && props.count !== null && props.count !== false;
    return h('label', { className: cx('hm-filter', props.className), 'data-content': content, style: props.style },
      h('input', attrs),
      h('span', { className: 'hm-filter__box', 'aria-hidden': 'true' }, h(SquareIcon), h(SquareTickIcon)),
      content === 'tag' ? h(Tag, { size: 'medium', className: 'hm-filter__tag' }, label) : h('span', { className: 'hm-filter__label body-small body-medium--mobile' }, label),
      hasCount ? h('span', { className: cx('hm-filter__count body-small', content === 'label' && 'body-medium--mobile') }, props.count) : null);
  }
  function FilterBlock(props) {
    return h('fieldset', Object.assign({ className: cx('hm-filter-block', props.className) },
      omit(props, ['label', 'hideLabel', 'children', 'className'])),
      h('legend', { className: cx('hm-filter-block__label label-extra-small', props.hideLabel && 'hm-visually-hidden') }, props.label),
      h('div', { className: 'hm-filter-block__options' }, props.children));
  }
  function Filters(props) {
    return h('div', Object.assign({ className: cx('hm-filters', props.className) }, omit(props, ['children', 'className'])), props.children);
  }

  // FilterChildren (Figma `filter children`, decision 0296): the options inside the option above, indented
  function FilterChildren(props) {
    return h('div', Object.assign({ role: 'group' }, omit(props, ['className', 'children']), { className: cx('hm-filter-children', props.className) }), props.children);
  }

  /* ── FilterFacet / FiltersLayer / PlpHeader / SelectButton (mobile filters, Figma page `filters`, 2026-11-10) ──
     Gio: on mobile the filters open in a full-screen layer with nested levels (no accordion). `filters layer`
     (level main | facet): top bar (back on facet · title label/medium · close), body, actions sticky at the bottom
     (Reset secondary + Apply primary, large, the count as Apply's suffix, 0029). level=main: "Applied" recap
     (entity chips, large) + one `filter facet` per facet; level=facet: the options of one facet (`filter`).
     `PLP header` (device=mobile): "Filter" + the number of applied filters as suffix, and the sort, a native select
     drawn as a small secondary button with a trailing chevron (Gio: every select opens the native dropdown). */
  function ChevronRightIcon() { return icon('icon-chevron-right-small-thin'); }   // (= chevron-down turned)
  function ChevronLeftIcon() { return icon('icon-chevron-left-small-thin'); }
  function FilterFacet(props) {
    var hasValue = props.value !== undefined && props.value !== null && props.value !== false && props.value !== '';
    return h('button', Object.assign({ type: 'button', className: cx('hm-filter-facet', props.className) },
      omit(props, ['label', 'value', 'className', 'children'])),
      h('span', { className: 'hm-filter-facet__label label-medium' }, props.label),
      hasValue ? h('span', { className: 'hm-filter-facet__value body-small' }, props.value) : null,
      h('span', { className: 'hm-filter-facet__chevron', 'aria-hidden': 'true' }, h(ChevronRightIcon)));
  }
  function FiltersLayer(props) {
    var level = props.level || 'main';
    var titleId = useId();
    var hasApplied = props.applied !== undefined && props.applied !== null && props.applied !== false;
    return h('div', Object.assign({ className: cx('hm-filters-layer', props.className), 'data-level': level,
      role: props.role || 'group', 'aria-labelledby': titleId },
      omit(props, ['level', 'title', 'applied', 'appliedLabel', 'children', 'className', 'onBack', 'onClose', 'backLabel',
        'closeLabel', 'onApply', 'onReset', 'applyLabel', 'applyCount', 'resetLabel', 'role'])),
      h('div', { className: 'hm-filters-layer__bar' },
        h(IconButton, { className: 'hm-filters-layer__back', icon: h(ChevronLeftIcon), 'aria-label': props.backLabel || 'Back to filters',
          onClick: props.onBack, hidden: level !== 'facet', 'data-layer-back': '' }),
        h('h2', { id: titleId, className: 'hm-filters-layer__title label-medium', 'data-layer-title': '' }, props.title),
        h(IconButton, { className: 'hm-filters-layer__close', icon: h(CloseIcon), 'aria-label': props.closeLabel || 'Close filters',
          onClick: props.onClose, 'data-layer-close': '' })),
      h('div', { className: 'hm-filters-layer__body' },
        hasApplied || props.appliedLabel ? h('div', { className: 'hm-filters-layer__applied', hidden: level !== 'main' || !hasApplied, 'data-layer-applied': '' },
          h('p', { className: 'hm-filters-layer__applied-label label-extra-small' }, props.appliedLabel || 'Applied'),
          h('div', { className: 'hm-filters-layer__chips', 'data-layer-chips': '' }, props.applied)) : null,
        props.children),
      h('div', { className: 'hm-filters-layer__actions' },
        h(Button, { hierarchy: 'secondary', size: 'large', onClick: props.onReset, 'data-layer-reset': '' }, props.resetLabel || 'Reset'),
        h(Button, { hierarchy: 'primary', size: 'large', className: 'hm-filters-layer__apply', onClick: props.onApply,
          suffix: props.applyCount, 'data-layer-apply': '' }, props.applyLabel || 'Apply')));
  }
  function PlpHeader(props) {
    return h('div', Object.assign({ className: cx('hm-plp-header', props.className) }, omit(props, ['filters', 'view', 'sort', 'className'])),
      h('div', { className: 'hm-plp-header__controls' }, props.filters,
        // grid | list left of the sort (decision 0313); without it the sort sits alone at the end, as before
        props.view ? h('div', { className: 'hm-plp-header__end' }, props.view, props.sort) : props.sort),
      h('div', { className: 'hm-plp-header__rule', 'aria-hidden': 'true' }));
  }
  /* ── MenuItem / MenuGroup / MenuLayer (mobile menu, Figma page `menu`, proposal 2026-11-12) ──
     Opened by the header hamburger. `menu layer`: the frame of `filters layer` (bar: title label/medium + close;
     body scrolls on its own) without the actions. Body: padding small (top) / medium-small (bottom) × page-margin-mobile,
     groups 24 apart (Figma literal, no token). `menu item` (state default | current): a link row like `filter facet`
     without the chevron, padding medium-small × small, 1px border-divider-strong at the bottom; label label-medium
     (uppercase), detail body-small text-moderate; current = the page you are on (aria-current) on tab-background-active.
     Legal links: body-small, wrap, gap medium-small × small, padding-x small (Gio 2026-11-12: rows keep padding 8). */
  function MenuItem(props) {
    var current = !!props.current;
    var hasDetail = props.detail !== undefined && props.detail !== null && props.detail !== false && props.detail !== '';
    // no href → a <button> (an action in the menu, e.g. the admin's Sign out, decision 0089)
    return h(props.href ? 'a' : 'button', Object.assign(props.href ? {} : { type: 'button' }, { className: cx('hm-menu-item', props.className), 'data-state': current ? 'current' : 'default',
      'aria-current': current ? 'page' : undefined }, omit(props, ['label', 'detail', 'current', 'className', 'children'])),
      h('span', { className: 'hm-menu-item__label label-medium' }, props.label),
      hasDetail ? h('span', { className: 'hm-menu-item__detail body-small' }, props.detail) : null);
  }
  function MenuGroup(props) {
    return h('div', Object.assign({ className: cx('hm-menu-group', props.className) }, omit(props, ['children', 'className'])), props.children);
  }
  function MenuLayer(props) {
    var titleId = useId();
    return h('div', Object.assign({ className: cx('hm-menu-layer', props.className) },
      omit(props, ['title', 'legal', 'legalLabel', 'onClose', 'closeLabel', 'back', 'onBack', 'backLabel', 'children', 'className'])),
      h('div', { className: 'hm-menu-layer__bar' },
        // a nested level (decision 0271): back to the level above, as `filters layer` level=facet
        props.back ? h(IconButton, { className: 'hm-menu-layer__back', icon: h(ChevronLeftIcon), 'aria-label': props.backLabel || 'Back',
          onClick: props.onBack, 'data-menu-back': '' }) : null,
        h('h2', { id: titleId, className: 'hm-menu-layer__title label-medium' }, props.title || 'Menu'),
        h(IconButton, { className: 'hm-menu-layer__close', icon: h(CloseIcon), 'aria-label': props.closeLabel || 'Close menu',
          onClick: props.onClose, 'data-menu-close': '' })),
      h('nav', { className: 'hm-menu-layer__body', 'aria-labelledby': titleId },
        props.children,
        props.legal ? h('div', { className: 'hm-menu-layer__legal body-small', role: 'group', 'aria-label': props.legalLabel || 'Legal' }, props.legal) : null));
  }

  /* ── Footer / FooterLinks / FooterNewsletter (Figma page `footer`: `footer` device=desktop | mobile,
     `footer link list` group=shop | info | social, `footer newsletter`, `footer legal`; decision 0077) ──
     One responsive markup: desktop = newsletter and the link columns side by side, mobile (--mobile) = stacked,
     links in two columns. The page gives the content: the DS has no site data. */
  function Footer(props) {
    return h('footer', Object.assign({ className: cx('hm-footer', props.className) },
      omit(props, ['newsletter', 'children', 'navLabel', 'legal', 'legalLabel', 'copyright', 'className'])),
      h('div', { className: 'hm-footer__main' },
        props.newsletter ? h('div', { className: 'hm-footer__newsletter' }, props.newsletter) : null,   // Figma boolean `newsletter`
        h('nav', { className: 'hm-footer__links', 'aria-label': props.navLabel || 'Footer' }, props.children)),
      h('div', { className: 'hm-footer__bottom body-small' },
        props.copyright ? h('p', { className: 'hm-footer__copyright' }, props.copyright) : null,   // Figma `copyright`
        props.legal ? h('div', { className: 'hm-footer__legal', role: 'group', 'aria-label': props.legalLabel || 'Legal' }, props.legal) : null));
  }
  // Figma `footer link list`: one column of links. `links` = [{ href, label }]. `label` names the list for screen readers
  // (aria-label: the columns have no titles in Figma). No useId: the storefront renders the footer as its own React
  // root, where generated ids would repeat the page's.
  function FooterLinks(props) {
    return h('div', Object.assign({ className: cx('hm-footer-links', props.className) }, omit(props, ['links', 'label', 'className'])),
      h('ul', { className: 'hm-footer-links__list body-small', role: 'list', 'aria-label': props.label },
        (props.links || []).map(function (l) {
          return h('li', { key: l.href + l.label }, h('a', { href: l.href, rel: l.rel, target: l.target }, l.label));
        })));
  }
  // Figma `footer newsletter`: a plain HTML form (works without JS) → the provider's subscribe endpoint (Buttondown,
  // double opt-in). Input text field (label) + secondary Button, then the note (`note`, links inside are underlined).
  // `endpoint` (decision 0103): the site's own signup function; the page script (apps/storefront/scripts/newsletter.js)
  // posts there and answers in place, in the status line, and falls back to `action` if the function can't be reached.
  // The hidden `website` field is a honeypot for bots.
  function FooterNewsletter(props) {
    var base = props.id || 'hm-footer-newsletter';   // fixed ids, not useId (see FooterLinks)
    var noteId = base + '-note';
    // layout stacked (Figma `home newsletter compact`, decision 0306): the field over a primary Subscribe that fills the width
    var stacked = props.layout === 'stacked';
    return h('form', Object.assign({ className: cx('hm-footer-newsletter', props.className), action: props.action, method: props.method || 'post',
      'data-newsletter-endpoint': props.endpoint || undefined, 'data-layout': stacked ? 'stacked' : undefined },
      omit(props, ['action', 'method', 'endpoint', 'label', 'hideLabel', 'placeholder', 'submitLabel', 'note', 'name', 'className', 'layout'])),
      h('div', { className: 'hm-footer-newsletter__row' },
        // hideLabel (Figma `input label` off, home newsletter): the label stays for assistive tech as aria-label
        h(Input, { id: base + '-email', className: 'hm-footer-newsletter__input', label: props.hideLabel ? undefined : props.label || 'Newsletter',
          'aria-label': props.hideLabel ? props.label || 'Email' : undefined, type: 'email', name: props.name || 'email',
          placeholder: props.placeholder || 'Your email', autoComplete: 'email', required: true, 'aria-describedby': props.note ? noteId : undefined }),
        h(Button, { hierarchy: stacked ? 'primary' : 'secondary', type: 'submit' }, props.submitLabel || 'Subscribe')),
      props.endpoint ? h('div', { className: 'hm-visually-hidden', 'aria-hidden': 'true' },
        h('label', null, 'Website', h('input', { type: 'text', name: 'website', tabIndex: -1, autoComplete: 'off' }))) : null,
      // the answer after submit (filled by the page script): sent → replaces the row; error → under the row
      props.endpoint ? h('p', { className: 'hm-footer-newsletter__status body-small', role: 'status', tabIndex: -1, hidden: true, 'data-newsletter-status': '' }) : null,
      props.note ? h('p', { id: noteId, className: 'hm-footer-newsletter__note body-small' }, props.note) : null);
  }

  // a native <select> drawn as a Button (Figma: button + trailing icon chevron-down): the select is invisible over
  // the button, so the platform picker opens (Gio, 2026-11-10). The visible text is the selected option's label.
  function SelectButton(props) {
    var options = props.options || [];
    var value = props.value !== undefined ? props.value : props.defaultValue;
    var current = options.filter(function (o) { return o.value === value; })[0] || options[0] || { label: '' };
    var size = props.size || 'small';
    return h('span', { className: cx('hm-button hm-select-button', props.className), 'data-hierarchy': props.hierarchy || 'secondary', 'data-size': size, 'data-layout': props.layout || 'hug' },
      h('span', { className: cx('hm-button__label', (size === 'small' || size === 'extra-small') ? 'label-extra-small' : 'label-medium') },
        props.prefix ? h('span', { className: 'hm-button__prefix' }, props.prefix) : null,   // Figma `prefix` ("Sort:", desktop)
        h('span', { 'data-select-label': '' }, current.label)),
      h('span', { className: 'hm-button__icon', 'aria-hidden': 'true' }, h(ChevronDownLargeIcon)),
      h('select', Object.assign({ className: 'hm-select-button__control' },
        omit(props, ['options', 'className', 'hierarchy', 'size', 'layout', 'prefix'])),
        options.map(function (o) { return h('option', { key: o.value, value: o.value }, o.label); })));
  }

  /* ── EntityField + EntityChip ──────────────────────────────────────────
     Figma (Gio approved 2026-11-10, decision 0020): the `input` with `chips` on (field padding 6), `entity chip`
     (page tags; state default | hover | focus) and `entity option` (page input › building blocks; kind entity | alias |
     create × state default | active). Examples: BACKEND → Create, "Entity field (chips), examples" (2106:676).
     A field whose value is a list of entities (artists, labels, tags): each chosen entity is a chip, text that is not
     a chip is not a value. Suggestions in a menu below the field (WAI-ARIA combobox + listbox, keyboard: arrows,
     Enter, Escape, Backspace on the empty field removes the last chip). `multiple={false}`: one chip, and the text
     box is hidden while it is there (remove the chip to change it). */
  function XThinIcon() { return icon('icon-x-thin'); }
  function TickLargeThinIcon() { return icon('icon-tick-large-thin'); }   // leading icon of "In bag" (decision 0058)
  function ClockCounterClockwiseIcon() { return icon('icon-clock-counter-clockwise'); }   // leading icon of "Reserved" (proposal, design/open.md)
  function EnvelopeIcon() { return icon('icon-envelope'); }   // trailing icon of "(Reserved) Notify me" (decision 0065)
  function PlusSmallThinIcon() { return icon('icon-plus-small-thin'); }
  function EntityChip(props) {
    var label = props.label !== undefined ? props.label : props.children;
    var size = props.size || 'medium';   // Figma `size` (2026-11-10): medium 24px | large 44px (mobile, body/medium, × 44 × 44)
    return h('span', Object.assign({ className: cx('hm-entity-chip', props.className), 'data-state': props.state, 'data-size': size },
      omit(props, ['label', 'children', 'className', 'onRemove', 'removeLabel', 'removeHref', 'state', 'size'])),
      h('span', { className: cx('hm-entity-chip__label', size === 'large' ? 'body-medium' : 'body-small') }, label),
      // removeHref: removing goes to another page (the collection chip of a collection PLP, decision 0178): a link
      props.removeHref
        ? h('a', { className: 'hm-entity-chip__remove', href: props.removeHref, 'aria-label': props.removeLabel || ('Remove ' + label) }, h(CloseIcon))
        : h('button', { type: 'button', className: 'hm-entity-chip__remove', 'aria-label': props.removeLabel || ('Remove ' + label),
          onClick: props.onRemove, tabIndex: props.onRemove ? undefined : -1 }, h(CloseIcon)));
  }
  function entityMatches(options, text, taken, limit) {
    var t = String(text || '').trim().toLowerCase();
    if (!t) return [];
    var starts = [], contains = [];
    (options || []).forEach(function (e) {
      if (taken[e.id]) return;
      var n = e.name.toLowerCase();
      if (n.indexOf(t) === 0) starts.push({ entity: e, alias: null });
      else if (n.indexOf(t) > 0) contains.push({ entity: e, alias: null });
      else {
        var a = (e.aliases || []).filter(function (x) { return x.toLowerCase().indexOf(t) >= 0; })[0];
        if (a) (a.toLowerCase().indexOf(t) === 0 ? starts : contains).push({ entity: e, alias: a });
      }
    });
    return starts.concat(contains).slice(0, limit || 8);
  }
  function EntityField(props) {
    var id = useStableId(props.id);
    var listId = id + '-options', supportId = id + '-support';
    var value = props.value || [];
    var multiple = props.multiple !== false;
    var ts = React.useState(''), text = ts[0], setText = ts[1];
    var os = React.useState(false), open = os[0], setOpen = os[1];
    var as = React.useState(0), active = as[0], setActive = as[1];
    var inputRef = React.useRef(null);
    var taken = {};
    value.forEach(function (v) { if (v.id) taken[v.id] = true; });
    // showAll (decision 0303): a short closed list. Focus opens every option not chosen yet, typing narrows it, no cap of 8.
    var showAll = props.showAll === true;
    var trimmed = text.trim();
    var matches = showAll && !trimmed
      ? (props.options || []).filter(function (e) { return !taken[e.id]; }).map(function (e) { return { entity: e, alias: null }; })
      : entityMatches(props.options, text, taken, showAll ? (props.options || []).length : undefined);
    var exact = trimmed && (props.options || []).some(function (e) { return e.name.toLowerCase() === trimmed.toLowerCase(); }) ||
                value.some(function (v) { return v.name.toLowerCase() === trimmed.toLowerCase(); });
    var items = matches.map(function (m) { return { kind: m.alias ? 'alias' : 'entity', entity: m.entity, alias: m.alias }; });
    if (trimmed && !exact && props.allowCreate !== false) items.push({ kind: 'create', name: trimmed });
    var showMenu = open && items.length > 0;
    var cur = Math.min(active, items.length - 1);
    var menuRef = React.useRef(null);
    // the list scrolls when it is long: keep the active option in view while the arrows move it
    React.useEffect(function () {
      var el = showMenu && menuRef.current && menuRef.current.children[cur];
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    }, [showMenu, cur]);
    var hasError = props.error !== undefined && props.error !== null && props.error !== false && props.error !== '';
    var support = hasError ? props.error : props.supportText;
    var full = !multiple && value.length > 0;

    function choose(item) {
      if (!item) return;
      var chip = item.kind === 'create' ? { id: null, name: item.name } : { id: item.entity.id, name: item.entity.name };
      var next = multiple ? value.concat([chip]) : [chip];
      if (props.onChange) props.onChange(next, { added: chip, alias: item.alias || null });
      setText(''); setActive(0); setOpen(false);
    }
    function remove(i) {
      var next = value.filter(function (_, j) { return j !== i; });
      if (props.onChange) props.onChange(next, { removed: value[i] });
      setTimeout(function () { if (inputRef.current) inputRef.current.focus(); }, 0);
    }
    function onKeyDown(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); else setActive(items.length ? (cur + 1) % items.length : 0); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(items.length ? (cur - 1 + items.length) % items.length : 0); }
      else if (e.key === 'Enter') { if (showMenu) { e.preventDefault(); choose(items[cur]); } }
      else if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); } }
      else if (e.key === 'Backspace' && !text && value.length) { e.preventDefault(); remove(value.length - 1); }
    }
    // leaving the field: an exact official name becomes its chip; anything else stays as (unsaved) text
    function onBlur() {
      setOpen(false);
      var m = trimmed && (props.options || []).filter(function (e) { return !taken[e.id] && e.name.toLowerCase() === trimmed.toLowerCase(); })[0];
      if (m) choose({ kind: 'entity', entity: m });
    }
    var optionId = function (i) { return id + '-option-' + i; };

    return h('div', {
      className: cx('hm-input hm-entity-field', props.className), style: props.style,
      'data-invalid': hasError ? 'true' : undefined
    },
      (props.label || props.optional) ? h('label', { className: 'hm-input__top', htmlFor: id },
        h('span', { className: 'hm-input__label body-small' }, props.label),
        props.optional ? ' ' : null,
        props.optional ? h('span', { className: 'hm-input__optional body-small' }, props.optionalLabel || 'Optional') : null) : null,
      h('div', { className: 'hm-input__field hm-entity-field__field', onMouseDown: function (e) {
          if (e.target === e.currentTarget && inputRef.current) { e.preventDefault(); inputRef.current.focus(); }
        } },
        value.length ? h('ul', { className: 'hm-entity-field__chips', 'aria-label': (props.label || '') + ': chosen' },
          value.map(function (v, i) {
            return h('li', { key: (v.id || 'new') + ':' + v.name }, h(EntityChip, { label: v.name, onRemove: function () { remove(i); } }));
          })) : null,
        full ? null : h('input', {
          ref: inputRef, id: id, type: 'text', className: 'hm-input__control hm-entity-field__control body-medium',
          role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': showMenu ? 'true' : 'false', 'aria-controls': listId,
          'aria-activedescendant': showMenu ? optionId(cur) : undefined,
          'aria-invalid': hasError ? 'true' : undefined, 'aria-describedby': support ? supportId : undefined,
          autoComplete: 'off', placeholder: props.placeholder, value: text, disabled: props.disabled,
          onChange: function (e) { setText(e.target.value); setOpen(true); setActive(0); },
          onFocus: function () { if (text || showAll) setOpen(true); }, onClick: function () { if (showAll) setOpen(true); }, onBlur: onBlur, onKeyDown: onKeyDown
        }),
        h('ul', { ref: menuRef, id: listId, role: 'listbox', className: 'hm-entity-field__menu', hidden: !showMenu, 'aria-label': props.label },
          showMenu ? items.map(function (it, i) {
            return h('li', {
              key: it.kind + (it.entity ? it.entity.id + (it.alias || '') : it.name), id: optionId(i), role: 'option',
              className: 'hm-entity-option body-medium', 'data-kind': it.kind, 'aria-selected': i === cur ? 'true' : 'false',
              onMouseDown: function (e) { e.preventDefault(); }, onMouseEnter: function () { setActive(i); },
              onClick: function () { choose(it); }
            },
              it.kind === 'create' ? h('span', { className: 'hm-entity-option__icon', 'aria-hidden': 'true' }, h(PlusSmallThinIcon)) : null,
              h('span', { className: 'hm-entity-option__label' },
                it.kind === 'create' ? (props.createLabel || 'Create') + ' “' + it.name + '”' : it.kind === 'alias' ? it.alias : it.entity.name),
              it.kind === 'alias' ? h('span', { className: 'hm-entity-option__official body-small' }, '→ ' + it.entity.name) : null);
          }) : null)),
      support ? h('p', { id: supportId, className: 'hm-input__support body-small' }, support) : null);
  }

  /* ── LinkedInput (Figma BACKEND → Create → `custom title`, decision 0147) ────────────────────────────
     A text field whose characters can link to an entity (an artist): Custom title. The links are character ranges
     [{ start, end, artist: { id, name } }] drawn underlined over the text (a backdrop behind a transparent input, so the
     field stays a native input). Select characters, or click a name of the record (`names`) or a link: a small bar
     (`title link bar`) appears under the field with Link artist / Change link and Clear link / Remove link. The bar never
     takes the focus, so Delete and typing work as usual and hide it. Link artist or ⌘K / Ctrl+K opens the menu
     (`title link menu`): a search box + the record's artists (`suggested`) first, then the matches in `options`.
     Clear unlinks exactly the selected characters (a link can split). Typing moves the links with the text: inside a
     link stays in it, right before or after it does not. onChange(value, links) gets both. */
  function linksCut(links, s, e) {
    var out = [];
    links.forEach(function (l) {
      if (l.end <= s || l.start >= e) { out.push(l); return; }
      if (l.start < s) out.push({ start: l.start, end: s, artist: l.artist });
      if (l.end > e) out.push({ start: e, end: l.end, artist: l.artist });
    });
    return out;
  }
  function linksTidy(links) {   // sorted, no empty link, same artist touching = one link
    var out = [];
    links.filter(function (l) { return l.end > l.start; }).sort(function (a, b) { return a.start - b.start; }).forEach(function (l) {
      var p = out[out.length - 1];
      var same = p && (p.artist.id && l.artist.id ? p.artist.id === l.artist.id : p.artist.name === l.artist.name);
      if (same && p.end >= l.start) p.end = Math.max(p.end, l.end);
      else out.push({ start: l.start, end: l.end, artist: l.artist });
    });
    return out;
  }
  function linksShift(links, a, b) {   // the text changed from a to b: [pre, oldEnd) became [pre, newEnd)
    var pre = 0; while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
    var suf = 0; while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
    var oldEnd = a.length - suf, newEnd = b.length - suf, delta = b.length - a.length;
    function ms(x) { return x >= oldEnd ? x + delta : x <= pre ? x : newEnd; }
    function me(x) { return x <= pre ? x : x >= oldEnd ? x + delta : pre; }
    return linksTidy(links.map(function (l) { return { start: ms(l.start), end: me(l.end), artist: l.artist }; }));
  }
  function wordChar(c) { return !!c && /[\p{L}\p{N}]/u.test(c); }
  function findWhole(text, part, from) {
    var lower = text.toLowerCase(), t = String(part || '').toLowerCase();
    if (!t) return -1;
    for (var at = lower.indexOf(t, from || 0); at >= 0; at = lower.indexOf(t, at + 1)) {
      if (!wordChar(text[at - 1]) && !wordChar(text[at + t.length])) return at;
    }
    return -1;
  }
  function LinkMenu(props) {
    var qs = React.useState(''), q = qs[0], setQ = qs[1];
    var as = React.useState(0), active = as[0], setActive = as[1];
    var ref = React.useRef(null);
    React.useEffect(function () { if (ref.current) ref.current.focus(); }, []);
    var t = q.trim().toLowerCase();
    var sug = (props.suggested || []).filter(function (a) { return !t || a.name.toLowerCase().indexOf(t) >= 0; });
    var x = props.text.trim().toLowerCase();
    var guess = x && sug.filter(function (a) {
      var n = a.name.toLowerCase();
      return n.indexOf(x) >= 0 || n.split(' ').some(function (w) { return w.length > 2 && x.indexOf(w) >= 0; });
    })[0];
    if (guess) sug = [guess].concat(sug.filter(function (a) { return a !== guess; }));
    var taken = {}; sug.forEach(function (a) { if (a.id) taken[a.id] = true; });
    var list = sug.map(function (a) { return { entity: a, note: a === guess && !props.current ? 'Suggested' : 'On this record' }; })
      .concat(entityMatches(props.options, q, taken, 8).map(function (m) { return { entity: m.entity, note: m.alias ? m.alias : null }; }))
      .slice(0, 8);
    var cur = Math.min(active, Math.max(0, list.length - 1));
    function onKeyDown(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(list.length ? (cur + 1) % list.length : 0); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(list.length ? (cur - 1 + list.length) % list.length : 0); }
      else if (e.key === 'Enter') { e.preventDefault(); if (list[cur]) props.onPick(list[cur].entity); }
      else if (e.key === 'Escape') { e.preventDefault(); props.onClose(); }
    }
    var listId = props.id + '-menu';
    return h('div', { className: 'hm-linked-input__menu', role: 'dialog', 'aria-label': props.label, style: { left: props.x + 'px' },
      onMouseDown: function (e) { e.stopPropagation(); } },
      h('input', { ref: ref, type: 'text', className: 'hm-linked-input__search body-medium', placeholder: props.placeholder,
        'aria-label': props.placeholder, role: 'combobox', 'aria-expanded': 'true', 'aria-controls': listId, autoComplete: 'off',
        'aria-activedescendant': list.length ? listId + '-' + cur : undefined,
        value: q, onChange: function (e) { setQ(e.target.value); setActive(0); }, onKeyDown: onKeyDown }),
      list.length ? h('ul', { id: listId, role: 'listbox', className: 'hm-linked-input__options', 'aria-label': props.label },
        list.map(function (it, i) {
          return h('li', { key: (it.entity.id || it.entity.name), id: listId + '-' + i, role: 'option',
            className: 'hm-entity-option body-medium', 'aria-selected': i === cur ? 'true' : 'false',
            'data-current': props.current && (props.current.id ? props.current.id === it.entity.id : props.current.name === it.entity.name) ? 'true' : undefined,
            onMouseDown: function (e) { e.preventDefault(); }, onMouseEnter: function () { setActive(i); },
            onClick: function () { props.onPick(it.entity); } },
            h('span', { className: 'hm-entity-option__label' }, it.entity.name),
            it.note ? h('span', { className: 'hm-entity-option__official body-small' }, it.note) : null);
        })) : null);
  }
  function LinkedInput(props) {
    var id = useStableId(props.id);
    var value = props.value || '', links = props.links || [];
    var wrap = React.useRef(null), ctl = React.useRef(null), dragging = React.useRef(false);
    var bs = React.useState({ left: 0, top: 0, width: 0, scroll: 0 }), box = bs[0], setBox = bs[1];
    var ms = React.useState(null), menu = ms[0], setMenu = ms[1];
    function measure() {
      var w = wrap.current; if (!w) return;
      var c = w.querySelector('.hm-input__control'); if (!c) return; ctl.current = c;
      var a = w.getBoundingClientRect(), b = c.getBoundingClientRect();
      var nb = { left: b.left - a.left, top: b.top - a.top, width: b.width, scroll: c.scrollLeft };
      setBox(function (o) { return o.left === nb.left && o.top === nb.top && o.width === nb.width && o.scroll === nb.scroll ? o : nb; });
    }
    React.useLayoutEffect(measure);
    React.useEffect(function () {
      function off() { setMenu(null); }
      function up() { if (!dragging.current) return; dragging.current = false; setTimeout(function () { sel.current(true); }, 0); }
      window.addEventListener('resize', measure); document.addEventListener('mousedown', off); document.addEventListener('mouseup', up);
      return function () { window.removeEventListener('resize', measure); document.removeEventListener('mousedown', off); document.removeEventListener('mouseup', up); };
    }, []);
    function xAt(i) {
      var bd = wrap.current.querySelector('.hm-linked-input__text'), w = document.createTreeWalker(bd, NodeFilter.SHOW_TEXT), n = 0, tn;
      while ((tn = w.nextNode())) {
        if (n + tn.length >= i) { var r = document.createRange(); r.setStart(tn, i - n); r.setEnd(tn, i - n); return r.getBoundingClientRect().left - wrap.current.getBoundingClientRect().left; }
        n += tn.length;
      }
      return box.left;
    }
    function open(s, e, whole) {
      setMenu({ open: false, start: s, end: e, text: value.slice(s, e), whole: whole || null,
        inside: links.filter(function (l) { return l.start < e && l.end > s; }),
        x: Math.max(0, Math.min(xAt(s), (wrap.current.clientWidth || 320) - 320)) });
    }
    function onSelect(fromMouse) {
      var c = ctl.current; if (!c || props.disabled || props.readOnly) return; measure();
      var s = c.selectionStart, e = c.selectionEnd;
      if (e > s) { open(s, e, null); return; }
      if (!fromMouse) { setMenu(null); return; }
      var at = links.filter(function (l) { return s >= l.start && s <= l.end; })[0];
      if (at) { open(at.start, at.end, at); return; }
      var known = null;
      (props.names || []).forEach(function (n) {
        for (var i = findWhole(value, n); i >= 0 && !known; i = findWhole(value, n, i + 1)) if (s >= i && s <= i + n.length) known = [i, i + n.length];
      });
      if (known) open(known[0], known[1], null); else setMenu(null);
    }
    var sel = React.useRef(onSelect); sel.current = onSelect;
    function emit(nextLinks) { if (props.onChange) props.onChange(value, nextLinks); }
    function pick(a) {
      emit(linksTidy(linksCut(links, menu.start, menu.end).concat([{ start: menu.start, end: menu.end, artist: { id: a.id || null, name: a.name } }])));
      var end = menu.end; setMenu(null);
      if (ctl.current) { ctl.current.focus(); ctl.current.setSelectionRange(end, end); }
    }
    function clear() { emit(linksTidy(linksCut(links, menu.start, menu.end))); setMenu(null); if (ctl.current) ctl.current.focus(); }
    var current = menu && menu.whole ? menu.whole.artist : null;
    var pieces = [], pos = 0;
    links.forEach(function (l, i) {
      if (l.start > pos) pieces.push(value.slice(pos, l.start));
      pieces.push(h('span', { key: i, className: 'hm-linked-input__link' }, value.slice(l.start, l.end)));
      pos = l.end;
    });
    if (pos < value.length) pieces.push(value.slice(pos));
    var inputProps = omit(props, ['links', 'options', 'suggested', 'names', 'onChange', 'className', 'style', 'linkLabel', 'menuPlaceholder']);
    return h('div', { ref: wrap, className: cx('hm-linked-input', props.className), style: props.style,
        onMouseDown: function (e) { e.stopPropagation(); if (ctl.current && e.target === ctl.current) dragging.current = true; },
        onKeyDown: function (e) {
          if (e.target !== ctl.current || ['Shift', 'Control', 'Meta', 'Alt'].indexOf(e.key) >= 0) return;
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (menu) setMenu(Object.assign({}, menu, { open: true })); return; }
          if (!e.shiftKey && e.key.indexOf('Arrow') !== 0) setMenu(null);
        },
        onKeyUp: function (e) { if (e.target === ctl.current && e.shiftKey && e.key !== 'Shift') onSelect(false); } },
      h(Input, Object.assign({}, inputProps, { id: id, value: value, onScroll: measure,
        onChange: function (e) { var v = e.target.value; setMenu(null); if (props.onChange) props.onChange(v, linksShift(links, value, v)); },
        onSelect: function () { if ('ontouchstart' in window) onSelect(true); } })),
      h('div', { className: 'hm-linked-input__backdrop', 'aria-hidden': 'true', style: { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px' } },
        h('div', { className: 'hm-linked-input__text body-medium', style: { transform: 'translateX(' + (-box.scroll) + 'px)' } }, pieces)),
      menu && !menu.open ? h('div', { className: 'hm-linked-input__bar', role: 'toolbar', 'aria-label': props.linkLabel || 'Link artist', style: { left: menu.x + 'px' },
          onMouseDown: function (e) { e.preventDefault(); e.stopPropagation(); } },   // keeps the focus and the selection in the field
        h(Button, { hierarchy: 'secondary', size: 'extra-small', title: '⌘K', onClick: function () { setMenu(Object.assign({}, menu, { open: true })); } },
          current ? 'Change link' : (props.linkLabel || 'Link artist')),
        menu.inside.length ? h(Button, { hierarchy: 'secondary', size: 'extra-small', onClick: clear }, menu.whole ? 'Remove link' : 'Clear link') : null) : null,
      menu && menu.open ? h(LinkMenu, { key: menu.start + '-' + menu.end, id: id, label: props.linkLabel || 'Link artist', text: menu.text,
        placeholder: props.menuPlaceholder || 'Search artist', suggested: props.suggested, options: props.options, current: current, x: menu.x,
        onPick: pick, onClose: function () { setMenu(null); if (ctl.current) ctl.current.focus(); } }) : null);
  }
  LinkedInput.cut = linksCut; LinkedInput.tidy = linksTidy; LinkedInput.shift = linksShift; LinkedInput.find = findWhole;

  /* ── Create / Edit listing sections (Figma BACKEND → Create, Gio 2026-11-17) ──
     FormSectionHead (`form section head`): the heading of a form section, label/medium text/strong (like the old
       "Images" title).
     (A section nav, `form section nav`, was built in 0113 and removed in 0117.) */
  function FormSectionHead(props) {
    var Tag = 'h' + (props.headingLevel || 2);
    return h(Tag, Object.assign({}, omit(props, ['headingLevel', 'className', 'children']), { className: cx('hm-form-section-head label-medium', props.className) }), props.children);
  }

  /* ── Home (Figma page `Home`, Home v2 2026-11-18, decision 0120) ─────────
     SectionHead: `section head` — divider on top (boolean `divider`), then a row (gap small, top-aligned): title body/medium
       text/strong + `meta` (inline count "(12)", body/medium text/moderate, booleans `meta`), actions on the right
       (boolean `actions`: `play` "Play all", `see all`, secondary Buttons); gap small.
     GenreLinks: `genre links` (layout row | column): the genres as Tag size=large links + "All" (Button secondary
       extra-small, own line), gap small. No title (Gio 2026-11-18): a <nav> named "Genres". responsive = column on
       desktop, row on mobile.
     HomeIntro: `home intro` (device desktop | mobile): the welcome line, body/extra-large (desktop) · body/large (mobile).
     HomeNewsletter: `home newsletter` — 16 above and below, then a dashed box (the store name's dash, 1px divider/strong,
       8 on / 8 off), padding medium-small, gap small: SectionHead (no divider, no actions) + FooterNewsletter (label hidden).
     ProductTile: `product tile` (device desktop | mobile × state default | hover), page `product card`. A record in a home
       shelf: media, title block (name, release info, body/medium), price row (price + samples, space-between), Button
       fill. desktop: the cover 1:1. mobile: every photo in a horizontal swipe gallery, the next one peeking in (no
       counter: removed, decision 0336). responsive (default) = desktop above the breakpoint, mobile below (one markup).
     ViewToggle: `view toggle` (view grid | list): a secondary Button that switches a shelf between tiles and cards.
       view=grid reads "List view" (icon view-list); view=list reads "Grid view" (icon view-grid).
     CollectionCard: `collection card` (state default | hover, decision 0174): a link box, label centered (label/large,
       text/strong), 1px border divider/strong inside, padding medium-small, min height 96; hover = surface/hover on the
       whole card (as the product card, 0088). Focus: the browser ring (no focus token yet, open.md).
     HomeCollections: `home collections` (device desktop | mobile): the cards under the home intro, gap gutter/small;
       they share the full width, as many per row as fit at their minimum width (desktop 200, mobile 144; decision 0176),
       wrapped cards keep the column width. A <nav> named "Collections". */
  function SectionHead(props) {
    var HeadingTag = 'h' + (props.headingLevel || 2);
    var hasMeta = props.meta !== undefined && props.meta !== null && props.meta !== false;
    return h('div', Object.assign({}, omit(props, ['title', 'meta', 'headingLevel', 'divider', 'actions', 'titleId', 'className']), { className: cx('hm-section-head', props.className) }),
      props.divider === false ? null : h(Divider),
      h('div', { className: 'hm-section-head__row' },
        h(HeadingTag, { className: 'hm-section-head__title body-medium', id: props.titleId }, props.title,
          hasMeta ? h('span', { className: 'hm-section-head__meta' }, ' ', props.meta) : null),
        props.actions ? h('div', { className: 'hm-section-head__actions' }, props.actions) : null));
  }
  function GenreLinks(props) {
    var genres = props.genres || [];
    return h('nav', Object.assign({}, omit(props, ['genres', 'layout', 'allHref', 'allLabel', 'className', 'aria-label']),
      { className: cx('hm-genre-links', props.className), 'data-layout': props.layout || 'responsive', 'aria-label': props['aria-label'] || 'Genres' }),
      h('ul', { className: 'hm-genre-links__list' }, genres.map(function (g) {
        return h('li', { key: g.href }, h(Tag, { size: 'large', href: g.href, kind: g.kind }, g.label));
      })),
      props.allHref ? h(Button, { hierarchy: 'secondary', size: 'extra-small', href: props.allHref, className: 'hm-genre-links__all' }, props.allLabel || 'All') : null);
  }
  function HomeIntro(props) {
    var device = props.device || 'responsive';
    var type = device === 'desktop' ? 'body-extra-large' : device === 'mobile' ? 'body-large' : 'body-extra-large body-large--mobile';
    return h('p', Object.assign({}, omit(props, ['device', 'className', 'children']), { className: cx('hm-home-intro', type, props.className), 'data-device': device }), props.children);
  }
  function HomeNewsletter(props) {
    var titleId = (props.id || 'hm-home-newsletter') + '-title';
    // compact (Figma `home newsletter compact`, decisions 0306, 0308): box on surface/support-1, no border, title "Newsletter"
    return h('section', Object.assign({}, omit(props, ['title', 'headingLevel', 'device', 'compact', 'children', 'className']),
      { className: cx('hm-home-newsletter', props.className), 'data-device': props.device || 'responsive', 'data-compact': props.compact ? '' : undefined, 'aria-labelledby': titleId }),
      h('div', { className: 'hm-home-newsletter__box' },
        h(SectionHead, { title: props.title || (props.compact ? 'Newsletter' : 'Get new records first'), headingLevel: props.headingLevel, divider: false, titleId: titleId }),
        props.children));
  }
  function CollectionCard(props) {
    return h('a', Object.assign({}, omit(props, ['label', 'state', 'className', 'children']),
      { className: cx('hm-collection-card label-large', props.className), 'data-state': props.state }), props.label || props.children);
  }
  function HomeCollections(props) {
    var items = props.collections || [];
    return h('nav', Object.assign({}, omit(props, ['collections', 'device', 'className', 'aria-label']),
      { className: cx('hm-home-collections', props.className), 'data-device': props.device || 'responsive', 'aria-label': props['aria-label'] || 'Collections' }),
      h('ul', { className: 'hm-home-collections__list' }, items.map(function (c) {
        return h('li', { key: c.href }, h(CollectionCard, { href: c.href, label: c.label }));
      })));
  }
  /* ── ListenCard (Figma page Home → `listen card`, state idle | loaded; decisions 0355, 0362) ──
     One link of the home's Listen (admin → Content → Home): SoundCloud, YouTube or Mixcloud. idle = our own card:
     user (body/small, text/moderate), title (label/medium, text/strong), PlayerButton "Play" and a note (body/micro):
     nothing is asked of the platform, so no cookies, until Play. loaded = the platform's own player (iframe) in its
     place: SoundCloud 166 high (as the card), Mixcloud 120, YouTube 16:9. The static shop swaps idle → loaded in
     scripts/site.js from `data-listen-src`; `state="loaded"` renders the iframe directly (docs, tests). */
  var LISTEN_PLATFORM = { soundcloud: 'SoundCloud', youtube: 'YouTube', mixcloud: 'Mixcloud' };
  var LISTEN_ALLOW = { youtube: 'autoplay; encrypted-media; picture-in-picture; fullscreen' };
  function ListenCard(props) {
    var loaded = props.state === 'loaded';
    var platform = LISTEN_PLATFORM[props.platform] ? props.platform : 'soundcloud';
    var name = LISTEN_PLATFORM[platform];
    var label = (props.title || 'Mix') + ' on ' + name;
    var attrs = Object.assign({}, omit(props, ['user', 'title', 'src', 'note', 'state', 'platform', 'className']),
      { className: cx('hm-listen-card', props.className), 'data-state': loaded ? 'loaded' : 'idle', 'data-platform': platform,
        'data-listen-src': props.src, 'data-listen-title': label });
    if (loaded) return h('div', attrs, h('iframe', { className: 'hm-listen-card__player', title: label, src: props.src,
      allow: LISTEN_ALLOW[platform] || 'autoplay', allowFullScreen: platform === 'youtube' ? true : undefined, scrolling: 'no', frameBorder: '0' }));
    return h('div', attrs,
      h('div', { className: 'hm-listen-card__text' },
        props.user ? h('p', { className: 'hm-listen-card__user body-small' }, props.user) : null,
        h('p', { className: 'hm-listen-card__title label-medium' }, props.title || 'Mix')),
      h('div', { className: 'hm-listen-card__bottom' },
        h(PlayerButton, { className: 'hm-listen-card__play', 'data-listen-play': '', 'aria-pressed': undefined, 'aria-label': 'Play ' + label }, 'Play'),
        h('p', { className: 'hm-listen-card__note body-micro' }, props.note === undefined ? name + '\u2019s player needs cookies.' : props.note)));
  }
  /* ── CookieBanner (Figma page dialog → `cookie banner`, device desktop | mobile; decision 0364) ──
     A generic cookie banner (decision 0365): asks once whether the parts of the site that set cookies (today the home's
     Listen players: SoundCloud, YouTube, Mixcloud) may load. A bar across the bottom of the window: surface/base, a 1px
     border/divider/strong on top, padding 32 × 16 (24 × 16 on phones); desktop = text left, buttons right (416);
     phones = stacked. Not modal: the page stays usable. Accept / Reject, the same weight: no nudging. No close button.
     layout="dialog" (Figma layout=dialog, decision 0366, a try): a modal <dialog> centered on surface/scrim, the
     newsletter dialog's box (400, padding 16, full border); the page opens it with showModal(), so the site can't be
     used until the visitor answers.
     The markup ships `hidden`; scripts/site.js shows it and stores the answer (data-consent="yes" | "no"). */
  function CookieBanner(props) {
    var base = props.id || 'hm-cookie-banner';
    var dialog = props.layout === 'dialog';
    return h(dialog ? 'dialog' : 'section', Object.assign({}, omit(props, ['title', 'body', 'note', 'acceptLabel', 'rejectLabel', 'layout', 'className', 'children', dialog ? 'hidden' : '']), {
      id: base, className: cx(dialog ? 'hm-dialog' : null, 'hm-cookie-banner', props.className), 'data-layout': dialog ? 'dialog' : 'bar',
      'aria-labelledby': base + '-title', 'aria-describedby': base + '-body' }),
      h('div', { className: 'hm-cookie-banner__content' },
        h('h2', { id: base + '-title', className: 'hm-dialog__title label-large' }, props.title || 'Cookies'),
        h('p', { id: base + '-body', className: 'hm-dialog__body body-medium' }, props.body),
        props.note ? h('p', { className: 'hm-cookie-banner__note body-small' }, props.note) : null),
      h('div', { className: 'hm-cookie-banner__actions' },
        h(Button, { hierarchy: 'secondary', type: 'button', 'data-consent': 'yes' }, props.acceptLabel || 'Accept'),
        h(Button, { hierarchy: 'secondary', type: 'button', 'data-consent': 'no' }, props.rejectLabel || 'Reject')));
  }
  /* ── Price (Figma page `product card` → `price`, size × outline; decision 0210) ──
     A store price in a 1px border/divider/strong ellipse: fixed height (line height + 4), width hugs the text.
     Figma `size` (small | medium | large | extra large) = the text style of the slot it sits in: in code the Price
     inherits it from its parent (body-large in the card, body-medium in the tile…), so there is no size prop.
     Figma `outline` off = plain text in the price slot ("Your offer · 25€"; "Trade" and "Offer" keep it, decision 0230). Never used in the Bag. */
  function Price(props) {
    return h('span', Object.assign({}, omit(props, ['outline', 'className', 'children']),
      { className: cx('hm-price', props.className), 'data-outline': props.outline === false ? 'false' : undefined }), props.children);
  }
  function ProductTile(props) {
    var device = props.device || 'responsive';
    var titleId = useId();
    var images = (props.images || []).filter(function (img) { return img && img.src; });
    var many = images.length > 1 && device !== 'desktop';
    var media = h('div', { className: 'hm-product-tile__media' },
      h(props.href ? 'a' : 'div', Object.assign({ className: 'hm-product-tile__gallery' },
        props.href ? { href: props.href, 'aria-labelledby': titleId } : {},
        many ? { 'data-tile-gallery': '' } : {}),
        (images.length ? images : [null]).map(function (img, i) {
          if (device === 'desktop' && i > 0) return null;
          return h('span', { key: i, className: 'hm-product-tile__photo' },
            img ? h('img', { src: img.src, srcSet: img.srcSet, sizes: img.srcSet ? img.sizes : undefined, alt: i === 0 ? img.alt || '' : '', loading: 'lazy' }) : null);
        })),
      props.badge ? h(Badge, { className: 'hm-photo-badge' }, props.badge) : null);
    return h('article', Object.assign({
      className: cx('hm-product-tile', props.className),
      'data-device': device,
      'data-state': props.state && props.state !== 'default' ? props.state : undefined,   // doc-only pin (0009)
      'aria-labelledby': titleId
    }, omit(props, ['device', 'state', 'images', 'href', 'title', 'releaseInfo', 'price', 'samples', 'action', 'badge', 'headingLevel', 'className', 'children'])),
      media,
      h('div', { className: 'hm-product-tile__title-block' },
        h('h' + (props.headingLevel || 3), { id: titleId, className: 'hm-product-tile__name body-medium' }, props.title),
        props.releaseInfo ? h('p', { className: 'hm-product-tile__release body-medium' }, props.releaseInfo) : null),
      (props.price != null || props.samples) ? h('div', { className: 'hm-product-tile__price-row' },
        props.price != null ? h('p', { className: 'hm-product-tile__price body-medium' }, props.price) : null,
        props.samples ? h('div', { className: 'hm-product-tile__samples' }, props.samples) : null) : null,
      props.action ? h('div', { className: 'hm-product-tile__action' }, props.action) : null);
  }
  function ViewToggle(props) {
    var view = props.view || 'grid';
    return h(Button, Object.assign({ hierarchy: 'secondary' }, omit(props, ['view', 'className']), {
      className: cx('hm-view-toggle', props.className),
      'data-view': view,
      leadingIcon: icon(view === 'grid' ? 'icon-view-list' : 'icon-view-grid')   // the icon of the view it switches to (2026-12-27)
    }), view === 'grid' ? 'List view' : 'Grid view');
  }

  return { Button: Button, Pagination: Pagination, Tabs: Tabs, Tab: Tab, Header: Header, Logo: Logo, Breadcrumbs: Breadcrumbs, ActiveFilter: ActiveFilter, Tag: Tag, TagGroup: TagGroup,
           PlayerButton: PlayerButton, IconButton: IconButton, Player: Player, ProductInfo: ProductInfo, ProductCard: ProductCard, BagItem: BagItem, OrderItem: OrderItem, OrderRow: OrderRow, BagSummary: BagSummary, RelatedProducts: RelatedProducts, ProductReturnCard: ProductReturnCard, Gallery: Gallery, HamburgerIcon: HamburgerIcon, ArrowUpIcon: ArrowUpIcon, ArrowDownIcon: ArrowDownIcon, PlayIcon: PlayIcon, PauseIcon: PauseIcon, PreviousIcon: PreviousIcon, NextIcon: NextIcon, CloseIcon: CloseIcon,
           Input: Input, DropZone: DropZone, FileList: FileList, FileItem: FileItem, SearchIcon: SearchIcon, ChevronDownIcon: ChevronDownIcon, ChevronDownLargeIcon: ChevronDownLargeIcon, DragHandleIcon: DragHandleIcon,
           Checkbox: Checkbox, Toggle: Toggle, Alert: Alert, Divider: Divider, ActionPanel: ActionPanel, ListingStatus: ListingStatus, ListingLine: ListingLine, SquareIcon: SquareIcon, SquareTickIcon: SquareTickIcon, SquareMinusIcon: SquareMinusIcon, Dialog: Dialog, Toast: Toast, ToastRegion: ToastRegion,
           EntityField: EntityField, EntityChip: EntityChip, LinkedInput: LinkedInput, XThinIcon: XThinIcon, PlusSmallThinIcon: PlusSmallThinIcon, TickLargeThinIcon: TickLargeThinIcon, ClockCounterClockwiseIcon: ClockCounterClockwiseIcon, EnvelopeIcon: EnvelopeIcon,
           Radio: Radio, RadioGroup: RadioGroup, RadioEmptyIcon: RadioEmptyIcon, RadioDotIcon: RadioDotIcon,
           Filter: Filter, FilterBlock: FilterBlock, FilterChildren: FilterChildren, Filters: Filters,
           FilterFacet: FilterFacet, FiltersLayer: FiltersLayer, PlpHeader: PlpHeader, MenuItem: MenuItem, MenuGroup: MenuGroup, MenuLayer: MenuLayer, Footer: Footer, FooterLinks: FooterLinks, FooterNewsletter: FooterNewsletter, SelectButton: SelectButton, ChevronRightIcon: ChevronRightIcon, ChevronLeftIcon: ChevronLeftIcon,
           TradeNote: TradeNote, DiscogsCard: DiscogsCard, Step: Step,
           ReleaseOption: ReleaseOption, ReleaseList: ReleaseList, ChosenRelease: ChosenRelease, ListingNav: ListingNav, JumpTo: JumpTo, DiscogsLink: DiscogsLink, ContentGroupHead: ContentGroupHead, ContentRow: ContentRow, ContentEditorHead: ContentEditorHead, LinkRow: LinkRow, SectionRow: SectionRow, ProgressBar: ProgressBar, useDragOrder: useDragOrder, DragHandle: DragHandle, AdminBar: AdminBar, ListingsHead: ListingsHead, ListingsFilter: ListingsFilter, Stat: Stat, CratePhotoHead: CratePhotoHead, SideSwitch: SideSwitch, CameraViewer: CameraViewer, CropPreview: CropPreview, TurnBar: TurnBar, CheckLine: CheckLine, CaptureSlot: CaptureSlot, CaptureProgress: CaptureProgress, LabelReview: LabelReview, Thumbnail: Thumbnail, MediaStatus: MediaStatus, ListingRow: ListingRow, OfferRow: OfferRow, ActionBar: ActionBar, OrderBlock: OrderBlock, FormSectionHead: FormSectionHead, Marker: Marker, PriceFields: PriceFields,
           NewsletterDialog: NewsletterDialog, Drawer: Drawer, SectionHead: SectionHead, GenreLinks: GenreLinks, HomeIntro: HomeIntro, HomeNewsletter: HomeNewsletter, CollectionCard: CollectionCard, HomeCollections: HomeCollections, ListenCard: ListenCard, CookieBanner: CookieBanner, ProductTile: ProductTile, Price: Price, Badge: Badge, ViewToggle: ViewToggle };
});
