// Progressively enhances links marked with data-dialog-template (events, serving teams):
// a plain click opens the named <template> in this dialog, anything else follows the link.
export default () => ({
  canShare: 'share' in navigator,
  shareData: null,

  init() {
    document.querySelectorAll('a[data-dialog-template]').forEach((link) => {
      link.setAttribute('aria-haspopup', 'dialog');
    });

    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-dialog-template]');

      if (!link || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const template = document.getElementById(link.dataset.dialogTemplate);
      if (!template) return;

      event.preventDefault();
      this.show(template);
    });
  },

  show(template) {
    this.shareData = {
      title: template.dataset.title,
      text: template.dataset.shareText,
      url: new URL(template.dataset.url, window.location.href).href,
    };

    this.$refs.title.textContent = template.dataset.title;
    this.$refs.content.replaceChildren(template.content.cloneNode(true));
    this.$el.showModal();
    this.$refs.body.scrollTop = 0;
  },

  async share() {
    try {
      await navigator.share(this.shareData);
    } catch (error) {
      if (error.name !== 'AbortError') console.error(error);
    }
  },
});
