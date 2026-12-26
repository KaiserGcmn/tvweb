/* Hands the tiles to the TV's home screen and ends; see tiles.js. Started by the app, and by the TV every ten minutes. */
'use strict';
var busy = false;
function bye() { try { tizen.application.getCurrentApplication().exit(); } catch (e) {} }
module.exports.onStart = function () {};
module.exports.onRequest = function () { if (busy) return; busy = true; try { require('./tiles.js').publish('/home/owner/share/tvweb', bye); } catch (e) { bye(); } };
module.exports.onStop = module.exports.onExit = function () {};
