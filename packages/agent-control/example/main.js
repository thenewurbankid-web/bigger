// A small to-do app. It knows nothing about agents: the agent-control plugin finds its form and buttons by itself.
const todos = [{ title: "Water the plants", done: false }, { title: "Read chapter 2", done: false }]
const list = document.getElementById("list"), count = document.getElementById("count")

// draws the list again from the todos
function draw() {
  list.replaceChildren(...todos.map((t, i) => {
    const li = document.createElement("li"); li.className = t.done ? "done" : ""
    const box = document.createElement("input"); box.type = "checkbox"; box.checked = t.done; box.setAttribute("aria-label", "Done: " + t.title)
    box.onchange = () => { t.done = box.checked; draw() }
    const span = document.createElement("span"); span.textContent = t.title
    const del = document.createElement("button"); del.textContent = "Delete"; del.setAttribute("aria-label", "Delete " + t.title)
    del.onclick = () => { todos.splice(i, 1); draw() }
    li.append(box, span, del); return li
  }))
  count.textContent = todos.filter((t) => !t.done).length + " left"
}

document.getElementById("add").onsubmit = (e) => {
  e.preventDefault()
  const input = e.target.elements.title
  if (input.value.trim()) todos.push({ title: input.value.trim(), done: false })
  input.value = ""; draw()
}
draw()
