const sections = [...document.querySelectorAll('section')]
const search = document.querySelector('input')
const links = sections.map(section => {
  const link = document.createElement('a')
  link.href = '#' + section.id
  link.textContent = section.querySelector('h1,h2').textContent
  document.querySelector('nav').append(link)
  return link
})
function highlight() {
  const active = sections.findLastIndex(section => section.getBoundingClientRect().top <= 140)
  links.forEach((link, i) => {
    if (i === Math.max(0, active)) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  })
}
highlight()
addEventListener('scroll', highlight, { passive: true })
search.addEventListener('input', () => {
  const term = search.value.trim().toLowerCase()
  let count = 0
  sections.forEach((section, i) => {
    const matches = section.textContent.toLowerCase().includes(term)
    links[i].hidden = !matches
    if (matches) count++
  })
  document.querySelector('[role=status]').textContent = term ? count + ' matching chapters' : ''
})
search.addEventListener('keydown', event => {
  if (event.key === 'Enter') links.find(link => !link.hidden)?.click()
})
for (const block of document.querySelectorAll('pre')) {
  const text = block.textContent
  const button = document.createElement('button')
  button.textContent = 'Copy'
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = 'Copied'
    } catch {
      button.textContent = 'Select text manually'
    }
    setTimeout(() => { button.textContent = 'Copy' }, 1800)
  }
  block.append(button)
}
