/*
 * Qualtrics JavaScript for the single practice page.
 * Paste into the question that holds the iframe (question > JavaScript).
 *
 * What it does:
 *  - hides the Next button until the participant finishes all 10 practice problems
 *  - copies the app's data into embedded data fields after every action
 *  - splits the chat transcript into chunks (chat_01, chat_02, ...) to stay
 *    under Qualtrics's embedded data length limits
 *
 * Every field written here must also be declared in Survey Flow
 * (see embedded-data-fields.txt), otherwise Qualtrics will not save it.
 */
Qualtrics.SurveyEngine.addOnload(function () {
  var APP_ORIGIN = "https://ai-reliance-chatbot.vercel.app"; // <- your Vercel URL, no trailing slash
  var CHUNK_SIZE = 1000; // characters per chat_XX field
  var MAX_CHUNKS = 50; // must match the number of chat_XX fields in Survey Flow

  var question = this;
  question.hideNextButton();

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function writeTranscript(text) {
    var chars = Array.from(text); // split by character, not UTF-16 unit
    var needed = Math.ceil(chars.length / CHUNK_SIZE);
    for (var i = 0; i < MAX_CHUNKS; i++) {
      var part = chars.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE).join("");
      Qualtrics.SurveyEngine.setEmbeddedData("chat_" + pad(i + 1), part);
    }
    Qualtrics.SurveyEngine.setEmbeddedData("chat_n", String(Math.min(needed, MAX_CHUNKS)));
    Qualtrics.SurveyEngine.setEmbeddedData("chat_trunc", needed > MAX_CHUNKS ? "1" : "0");
  }

  function onMessage(event) {
    if (event.origin !== APP_ORIGIN) return;
    var data = event.data;
    if (!data || data.source !== "ai-reliance-chatbot") return;

    var fields = data.fields || {};
    for (var key in fields) {
      if (Object.prototype.hasOwnProperty.call(fields, key)) {
        Qualtrics.SurveyEngine.setEmbeddedData(key, String(fields[key]));
      }
    }
    if (typeof data.transcript === "string") writeTranscript(data.transcript);
    if (data.type === "complete") question.showNextButton();
  }

  window.addEventListener("message", onMessage);
  Qualtrics.SurveyEngine.addOnUnload(function () {
    window.removeEventListener("message", onMessage);
  });
});
