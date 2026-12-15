const API_URL = "http://127.0.0.1:8000";

export async function loginUser(username, password) {
  const formData = new URLSearchParams();

  formData.append("username", username);
  formData.append("password", password);

  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Login failed");
  }

  return data;
}


export async function registerUser(username, email, password) {
  const response = await fetch(`${API_URL}/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username,
      email,
      password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Registration failed");
  }

  return data;
}



export async function getCurrentUser(token) {
  const response = await fetch(`${API_URL}/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to get user");
  }

  return data;
}


export async function getChats(token) {
  const response = await fetch(`${API_URL}/chats`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to get chats");
  }

  return data;
}

export async function getMessages(token, chatId) {
  const response = await fetch(
    `${API_URL}/chats/${chatId}/messages?limit=50&offset=0`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to get messages");
  }

  return data;
}

export async function sendMessage(token, chatId, message, file = null) {
  const formData = new FormData();

  formData.append("message", message);

  if (file) {
    formData.append("file", file);
  }

  const response = await fetch(
    `${API_URL}/chats/${chatId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to send message");
  }

  return data;
}


export async function downloadFile(token, fileId, onProgress = null) {
  const response = await fetch(
    `${API_URL}/files/${fileId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error("Failed to download file");
  }

  if (!response.body) {
    throw new Error("Streaming download is not supported");
  }

  const totalSize = Number(response.headers.get("content-length")) || 0;

  const reader = response.body.getReader();

  const chunks = [];
  let downloadedSize = 0;

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    chunks.push(value);
    downloadedSize += value.length;

    if (onProgress) {
      onProgress({
        downloaded: downloadedSize,
        total: totalSize,
        percentage: totalSize
          ? Math.min(
              100,
              Math.round((downloadedSize / totalSize) * 100)
            )
          : null,
      });
    }
  }

  return new Blob(chunks, {
    type: response.headers.get("content-type") || "application/octet-stream",
  });
}



export async function searchUsers(token, username) {
  const response = await fetch(
    `${API_URL}/users/search?username=${encodeURIComponent(username)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to search users");
  }

  return data;
}

export async function createChat(token, userId) {
  const response = await fetch(`${API_URL}/chats`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      user_id: userId,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to create chat");
  }

  return data;
}

// =====================================================
// EDIT MESSAGE
// =====================================================

export async function editMessage(token, messageId, message) {
  const response = await fetch(
    `${API_URL}/messages/${messageId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message: message,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to edit message");
  }

  return data;
}

// =====================================================
// DELETE MESSAGE
// =====================================================

export async function deleteMessage(token, messageId) {
  const response = await fetch(
    `${API_URL}/messages/${messageId}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to delete message");
  }

  return data;
}

// =====================================================
// DELETE FILE MESSAGE FROM CHAT
// =====================================================

export async function deleteFileMessage(token, messageId) {
  const response = await fetch(
    `${API_URL}/messages/${messageId}/file`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to delete file message");
  }

  return data;
}


export async function forgotPassword(email) {
  const response = await fetch(`${API_URL}/forgot-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to generate reset token");
  }

  return data;
}

export async function resetPassword(resetToken, newPassword) {
  const response = await fetch(`${API_URL}/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      reset_token: resetToken,
      new_password: newPassword,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Password reset failed");
  }

  return data;
}


export async function changeUsername(token, username) {
  const response = await fetch(`${API_URL}/users/me/username`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ username }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to change username");
  }

  return data;
}

export async function deleteAccount(token, password) {
  const response = await fetch("http://127.0.0.1:8000/users/me", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to delete account");
  }

  return data;
}
