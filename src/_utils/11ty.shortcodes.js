import dayjs from "dayjs";

export const shortcodes = {
  svgIcon: function (name, cls = null, title = "") {
    const classAttr = cls ? ` class="${cls}"` : "";
    // An untitled icon sits beside visible text, so hide it rather than announce an unnamed image
    const a11y = title ? `<title>${title}</title>` : "";
    const hidden = title ? "" : ` aria-hidden="true"`;
    return `<svg${classAttr}${hidden}>${a11y}<use xlink:href="/_assets/svgSprite.svg#svg-${name}"></use></svg>`;
  },

  mapUrl: function (address) {
    if (!address) { return null }

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  },

  dateRange: function (startDate, endDate) {

    const my = 'MMMM YYYY';
    const y = 'YYYY';

    startDate = dayjs(startDate);
    if (endDate) {
      endDate = dayjs(endDate);
    } else {
      endDate = startDate;
    }

    if (startDate.format(my) === endDate.format(my)) {
      return startDate.format(my);
    }

    if (startDate.format(y) === endDate.format(y)) {
      return `${startDate.format('MMMM')} to ${endDate.format(my)}`;
    }

    return `${startDate.format(my)} to ${endDate.format(my)}`;
  }
}
