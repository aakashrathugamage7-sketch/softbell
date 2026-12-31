// Runs before the page paints so the theme never flashes. Follows the system until you choose.
document.documentElement.dataset.theme = localStorage.getItem('theme')
  || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
