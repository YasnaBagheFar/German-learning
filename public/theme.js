// Runs before the first paint, so the page never flashes in the wrong theme.
;(function () {
  var theme = null
  try {
    theme = localStorage.getItem("study-set-theme")
  } catch (e) {}
  var dark =
    theme === "dark" ||
    (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
  if (dark) document.documentElement.classList.add("dark")
})()
