;(function () {
  try {
    var theme = localStorage.getItem('arcorbit-theme')
    document.documentElement.classList.add(theme === 'light' ? 'light' : 'dark')
    var queryLanguage = new URLSearchParams(window.location.search).get('lang')
    var lang = queryLanguage
    if (lang !== 'ar' && lang !== 'en') {
      lang = localStorage.getItem('arcorbit-lang')
    }
    if (lang !== 'ar' && lang !== 'en') {
      lang =
        (navigator.language || 'en').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en'
    }
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  } catch {
    document.documentElement.classList.add('dark')
  }
})()
