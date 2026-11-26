const bwipjs = require('./bwip-js-browser.js');
const canvas = {
  width: 200,
  height: 100,
  getContext() {
    return {
      setTransform() {},
      fillStyle: '',
      fillRect() {},
      getImageData() { return { data: new Uint8ClampedArray(200*100*4), width:200, height:100 }; },
      putImageData() { return this; }
    };
  }
};
const drawing = bwipjs.drawingCanvas(canvas);
drawing.setopts({ bcid: 'code128', text: 'LIMS-12345', scale: 4, height: 30, backgroundcolor: 'ffffff', barcolor: '#111111', textcolor: '#111111', includetext: true, textxalign: 'left', font: 'monospace', fontsize: 9 });
drawing.init(200, 100);
const bw = new (bwipjs.BWIPJS)(drawing);
const bwippopts = {};
for (var id in { bcid: 'code128', text: 'LIMS-12345', scale: 4, height: 30, backgroundcolor: 'ffffff', barcolor: '#111111', textcolor: '#111111', includetext: true, textxalign: 'left', font: 'monospace', fontsize: 9 }) {
  if (id !== 'bcid') bwippopts[id] = opts[id];
}
const encoder = bwipp_lookup('code128');
bwipp_encode(bw, encoder, 'LIMS-12345', bwippopts);
const res = bw.render();
console.log('render:', res && res.width, res && res.height, 'canvas:', res === canvas);
