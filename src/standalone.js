const start=normalize(JSON.parse(document.querySelector('#project').textContent));
document.title=start.title+' · 交互原型';
document.querySelector('#name').textContent=start.title;
let app;
function reset(){app=mountViewer(document.querySelector('#viewer'),start)}
document.querySelector('#reset').onclick=reset;
reset();
