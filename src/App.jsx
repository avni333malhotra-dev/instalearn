import React, { useState } from "react";
import axios from "axios";

function App() {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);

  async function uploadFile() {
    const form = new FormData();
    form.append("file", file);
    const res = await axios.post("http://localhost:5000/api/upload", form);
    setText(res.data.text);
  }

  async function generate(type) {
    setLoading(true);
    const res = await axios.post("http://localhost:5000/api/generate", {
      type,
      text,
    });
    setOutput(res.data.result);
    setLoading(false);
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>InstaLearn MVP</h1>
      <textarea
        rows="6"
        value={text}
        onChange={(e) => setText(e.target.value)}
        style={{ width: "100%" }}
      />

      <div>
        <input
          type="file"
          onChange={(e) => setFile(e.target.files[0])}
          accept=".pdf,.txt"
        />
        <button onClick={uploadFile}>Upload</button>
      </div>

      <div>
        <button onClick={() => generate("summary")}>Summary</button>
        <button onClick={() => generate("quiz")}>Quiz</button>
        <button onClick={() => generate("flashcards")}>Flashcards</button>
      </div>

      {loading && <p>Loading...</p>}

      <pre style={{ whiteSpace: "pre-wrap" }}>
        {output ? JSON.stringify(output, null, 2) : ""}
      </pre>
    </div>
  );
}

export default App;
