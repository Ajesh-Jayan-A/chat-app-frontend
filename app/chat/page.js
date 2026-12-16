
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  getCurrentUser,
  getChats,
  getMessages,
  sendMessage,
  downloadFile,
  searchUsers,
  createChat,
  editMessage,
  deleteMessage,
  deleteFileMessage,
  changeUsername,
  deleteAccount
} from "../../lib/api";

export default function ChatPage() {
  const router = useRouter();

  // =====================================================
  // STATES
  // =====================================================

  const [username, setUsername] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);

  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);

  // User search
const [searchTerm, setSearchTerm] = useState("");
const [searchResults, setSearchResults] = useState([]);
const [searchingUsers, setSearchingUsers] = useState(false);
const [creatingChatId, setCreatingChatId] = useState(null);

  const [loadingMessages, setLoadingMessages] = useState(false);

  const [messageText, setMessageText] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const [showUsernameForm, setShowUsernameForm] = useState(false);
const [newUsername, setNewUsername] = useState("");
const [usernameLoading, setUsernameLoading] = useState(false);
const [usernameError, setUsernameError] = useState("");

// Account deletion
const [showDeleteAccount, setShowDeleteAccount] = useState(false);
const [deletePassword, setDeletePassword] = useState("");
const [deleteAccountLoading, setDeleteAccountLoading] = useState(false);
const [deleteAccountError, setDeleteAccountError] = useState("");

  // Message editing and deletion
const [editingMessageId, setEditingMessageId] = useState(null);
const [editText, setEditText] = useState("");
const [savingEdit, setSavingEdit] = useState(false);
const [deletingMessageId, setDeletingMessageId] = useState(null);

  // File upload
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Media previews and downloads
  const [mediaUrls, setMediaUrls] = useState({});
  const [loadingDownloads, setLoadingDownloads] = useState({});
  const [downloadProgress, setDownloadProgress] = useState({});
  const [downloadedFiles, setDownloadedFiles] = useState({});

  // Online status
  const [isOnline, setIsOnline] = useState(false);

  // WebSocket
  const websocketRef = useRef(null);
  const messageEndRef = useRef(null);

  // Temporary media URLs
  const mediaUrlsRef = useRef({});

  // Prevent duplicate automatic downloads
  const automaticMediaRequestsRef = useRef(new Set());



  // =====================================================
  // IDENTIFY OWN MESSAGE
  // =====================================================

  const isOwnMessage = (msg) => {
    if (
      msg.sender_id != null &&
      currentUserId != null
    ) {
      return (
        Number(msg.sender_id) === Number(currentUserId)
      );
    }

    return (
      msg.sender_username === username
    );
  };

  // =====================================================
  // LOAD USER + CHATS
  // =====================================================

  useEffect(() => {
    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/");
      return;
    }

    const loadData = async () => {
      try {
        const user = await getCurrentUser(token);

        setUsername(user.username);
        setCurrentUserId(user.id);

        const chatData = await getChats(token);

        setChats(chatData);

        if (chatData.length > 0) {
          setSelectedChat(chatData[0]);
        }
      } catch (error) {
        console.error("Failed to load data:", error);

        sessionStorage.removeItem("token");
        router.push("/");
      }
    };

    loadData();
  }, [router]);


  // =====================================================
// SEARCH USERS
// =====================================================

useEffect(() => {
  const username = searchTerm.trim();

  if (!username) {
    setSearchResults([]);
    setSearchingUsers(false);
    return;
  }

  let isActive = true;

  const timer = setTimeout(async () => {
    const token = sessionStorage.getItem("token");

    if (!token) return;

    try {
      setSearchingUsers(true);

      const results = await searchUsers(token, username);

      if (isActive) {
        setSearchResults(results);
      }
    } catch (error) {
      console.error("User search failed:", error);

      if (isActive) {
        setSearchResults([]);
      }
    } finally {
      if (isActive) {
        setSearchingUsers(false);
      }
    }
  }, 300);

  return () => {
    isActive = false;
    clearTimeout(timer);
  };
}, [searchTerm]);

  // =====================================================
  // LOAD MESSAGE HISTORY + CONNECT WEBSOCKET
  // =====================================================

  useEffect(() => {
    if (!selectedChat) return;

    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/");
      return;
    }

    let isActive = true;

    setIsOnline(false);

    // Close previous WebSocket
    if (websocketRef.current) {
      const previousWebSocket = websocketRef.current;

      websocketRef.current = null;

      if (
        previousWebSocket.readyState === WebSocket.OPEN ||
        previousWebSocket.readyState === WebSocket.CONNECTING
      ) {
        previousWebSocket.close();
      }
    }

    // Load message history
    const loadMessages = async () => {
      try {
        setLoadingMessages(true);

        const messageData = await getMessages(
          token,
          selectedChat.chat_id
        );

        if (!isActive) return;

        // Backend returns newest first.
        // Reverse to display oldest first in the conversation.
        setMessages(
  [...messageData].sort(
    (a, b) => Number(a.id) - Number(b.id)
  )
);
      } catch (error) {
        if (!isActive) return;

        console.error("Failed to load messages:", error);
        setMessages([]);
      } finally {
        if (isActive) {
          setLoadingMessages(false);
        }
      }
    };

    loadMessages();

    // Connect WebSocket
    const WS_URL = process.env.NEXT_PUBLIC_API_URL.replace(/^http/, "ws");

const websocketUrl =
  `${WS_URL}/ws/chats/` +
  `${selectedChat.chat_id}` +
  `?token=${encodeURIComponent(token)}`;

    const websocket = new WebSocket(websocketUrl);

    websocketRef.current = websocket;

    websocket.onopen = () => {
      console.log(
        "WebSocket connected:",
        selectedChat.chat_id
      );
    };

    websocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Online / offline status
        if (data.type === "status") {
          if (data.user_id === selectedChat.user_id) {
            setIsOnline(data.online);
          }

          return;
        }
        // Handle edited messages
if (data.type === "message_edited") {
  setMessages((previousMessages) =>
    previousMessages.map((msg) =>
      String(msg.id) === String(data.id)
        ? {
            ...msg,
            message: data.message,
          }
        : msg
    )
  );

  return;
}
// Handle deleted messages
if (data.type === "message_deleted") {
  setMessages((previousMessages) =>
    previousMessages.filter(
      (msg) => String(msg.id) !== String(data.id)
    )
  );

  return;
}

        // Receive messages and replace temporary sender message
setMessages((previousMessages) => {
  // Check whether this message already exists.
  const alreadyExists = previousMessages.some(
    (msg) => String(msg.id) === String(data.id)
  );

  if (alreadyExists) {
    return previousMessages;
  }

  // If this is our own message, replace its temporary version.
  if (Number(data.sender_id) === Number(currentUserId)) {
    const temporaryIndex = previousMessages.findIndex(
      (msg) =>
        String(msg.id).startsWith("local-") &&
        msg.sender_username === data.sender_username &&
        msg.message === data.message &&
        msg.chat_id === data.chat_id
    );

    if (temporaryIndex !== -1) {
  const updatedMessages = [...previousMessages];
  updatedMessages[temporaryIndex] = data;

  return updatedMessages.sort(
    (a, b) => {
      const idA = String(a.id);
      const idB = String(b.id);

      // Keep temporary messages at the end.
      if (idA.startsWith("local-")) return 1;
      if (idB.startsWith("local-")) return -1;

      return Number(idA) - Number(idB);
    }
  );
}
  }

  // Otherwise, add the incoming message normally.
  return [...previousMessages, data].sort(
  (a, b) => {
    const idA = String(a.id);
    const idB = String(b.id);

    if (idA.startsWith("local-")) return 1;
    if (idB.startsWith("local-")) return -1;

    return Number(idA) - Number(idB);
  }
);
});
      } catch (error) {
        console.error(
          "Failed to process WebSocket data:",
          error
        );
      }
    };

    websocket.onerror = (event) => {
      if (websocketRef.current !== websocket) return;

      console.error("WebSocket error:", event);
    };

    websocket.onclose = (event) => {
      console.log("WebSocket closed:", {
        code: event.code,
        reason: event.reason || "No reason provided",
        wasClean: event.wasClean,
      });
    };

    // Cleanup
    return () => {
      isActive = false;

      if (websocketRef.current === websocket) {
        websocketRef.current = null;
      }

      if (
        websocket.readyState === WebSocket.CONNECTING ||
        websocket.readyState === WebSocket.OPEN
      ) {
        websocket.close();
      }
    };
  }, [selectedChat, router]);


  useEffect(() => {
  messageEndRef.current?.scrollIntoView({
    behavior: "smooth",
    block: "end",
  });
}, [messages, selectedChat]);

  // =====================================================
  // AUTOMATICALLY LOAD SENDER'S OWN MEDIA
  // NEWEST TO OLDEST
  // =====================================================

  useEffect(() => {
    if (!currentUserId || messages.length === 0) return;

    const token = sessionStorage.getItem("token");

    if (!token) return;

    let cancelled = false;

    const loadSenderMedia = async () => {
      // Select only the current user's image/video messages.
      const ownMediaMessages = messages
        .filter((msg) => {
          const ownMessage =
            Number(msg.sender_id) === Number(currentUserId);

          const mimeType = msg.mime_type || "";

          const isMedia =
            mimeType.startsWith("image/") ||
            mimeType.startsWith("video/");

          return (
            ownMessage &&
            msg.file_id &&
            isMedia
          );
        })
        // Newest first
        .sort((a, b) => {
          const dateA = new Date(a.created_at).getTime();
          const dateB = new Date(b.created_at).getTime();

          if (dateA !== dateB) {
            return dateB - dateA;
          }

          return Number(b.id) - Number(a.id);
        });

      // Download sequentially, newest to oldest.
      for (const msg of ownMediaMessages) {
        if (cancelled) return;

        const fileId = String(msg.file_id);

        // Skip files already loaded or being requested.
        if (
          mediaUrlsRef.current[fileId] ||
          automaticMediaRequestsRef.current.has(fileId)
        ) {
          continue;
        }

        // Mark before requesting to prevent duplicates.
        automaticMediaRequestsRef.current.add(fileId);

        try {
          console.log(
            "Loading sender media:",
            msg.file_name
          );

          const blob = await downloadFile(
            token,
            msg.file_id
          );

          if (cancelled) return;

          const url = URL.createObjectURL(blob);

          mediaUrlsRef.current[fileId] = url;

          setMediaUrls((previous) => ({
            ...previous,
            [fileId]: url,
          }));
        } catch (error) {
          console.error(
            "Failed to load sender media:",
            msg.file_name,
            error
          );

          // Allow a future retry if loading failed.
          automaticMediaRequestsRef.current.delete(fileId);
        }
      }
    };

    loadSenderMedia();

    return () => {
      cancelled = true;
    };
  }, [messages, currentUserId]);

  // =====================================================
  // CLEANUP TEMPORARY MEDIA URLS
  // =====================================================

  useEffect(() => {
    return () => {
      Object.values(mediaUrlsRef.current).forEach((url) => {
        URL.revokeObjectURL(url);
      });

      mediaUrlsRef.current = {};
      automaticMediaRequestsRef.current.clear();
    };
  }, []);

  // =====================================================
// CREATE OR OPEN CHAT
// =====================================================

const handleStartChat = async (user) => {
  const token = sessionStorage.getItem("token");

  if (!token) {
    router.push("/");
    return;
  }

  try {
    setCreatingChatId(user.id);

    // Create a chat or retrieve an existing one.
    const createdChat = await createChat(token, user.id);

    // Refresh the chat list.
    const updatedChats = await getChats(token);

    setChats(updatedChats);

    // Find the chat returned by the backend.
    const chat = updatedChats.find(
      (item) =>
        Number(item.chat_id ?? item.id) ===
        Number(createdChat.id)
    );

    if (chat) {
      setSelectedChat(chat);
    } else {
      // Fallback if the refreshed chat list does not contain it.
      setSelectedChat({
        chat_id: createdChat.id,
        user_id: user.id,
        username: user.username,
      });
    }

    setMessages([]);
    setSearchTerm("");
    setSearchResults([]);
  } catch (error) {
    console.error("Failed to start chat:", error);
    alert(error.message || "Failed to start conversation.");
  } finally {
    setCreatingChatId(null);
  }
};

const handleChangeUsername = async (e) => {
  e.preventDefault();

  const updatedUsername = newUsername.trim();

  if (updatedUsername.length < 3 || updatedUsername.length > 50) {
    setUsernameError("Username must be between 3 and 50 characters.");
    return;
  }

  const token = sessionStorage.getItem("token");

  if (!token) {
    router.push("/");
    return;
  }

  try {
    setUsernameLoading(true);
    setUsernameError("");

    const data = await changeUsername(token, updatedUsername);

    setUsername(data.username);
    setNewUsername("");
    setShowUsernameForm(false);

    alert("Username updated successfully!");
  } catch (error) {
    setUsernameError(error.message);
  } finally {
    setUsernameLoading(false);
  }
};

// DELETE ACCOUNT
const handleDeleteAccount = async (e) => {
  e.preventDefault();

  const confirmed = window.confirm(
    "WARNING: This will permanently delete your account. This action cannot be undone. Are you absolutely sure?"
  );

  if (!confirmed) return;

  const token = sessionStorage.getItem("token");

  if (!token) {
    router.push("/");
    return;
  }

  try {
    setDeleteAccountLoading(true);
    setDeleteAccountError("");

    await deleteAccount(token, deletePassword);

    // Close WebSocket connection
    if (websocketRef.current) {
      websocketRef.current.close();
      websocketRef.current = null;
    }

    // Clear session
    sessionStorage.removeItem("token");

    // Redirect to login
    router.replace("/");
  } catch (error) {
    setDeleteAccountError(
      error.message || "Failed to delete account."
    );
  } finally {
    setDeleteAccountLoading(false);
  }
};
  // =====================================================
  // SEND TEXT MESSAGE
  // =====================================================

  const handleSendMessage = () => {
    const text = messageText.trim();

    if (!text || !selectedChat) return;

    const websocket = websocketRef.current;

    if (!websocket || websocket.readyState !== WebSocket.OPEN) {
      alert(
        "WebSocket is not connected. Please wait and try again."
      );

      return;
    }

    try {
      setSendingMessage(true);

      websocket.send(text);

      // Add own message locally because backend
      // excludes sender from text broadcasts.

      const localMessage = {
        id: `local-${Date.now()}-${Math.random()}`,
        chat_id: selectedChat.chat_id,
        sender_id: null,
        sender_username: username,
        message: text,
        message_type: "text",
        file_id: null,
        file_name: null,
        file_size: null,
        mime_type: null,
        created_at: new Date().toISOString(),
      };

      setMessages((previousMessages) => [
        ...previousMessages,
        localMessage,
      ]);

      setMessageText("");
    } catch (error) {
      console.error("Failed to send message:", error);
      alert("Failed to send message.");
    } finally {
      setSendingMessage(false);
    }
  };

  // =====================================================
// START EDITING A MESSAGE
// =====================================================

const handleEditMessage = (msg) => {
  setEditingMessageId(msg.id);
  setEditText(msg.message || "");
};


// =====================================================
// CANCEL MESSAGE EDITING
// =====================================================

const handleCancelEdit = () => {
  setEditingMessageId(null);
  setEditText("");
};


// =====================================================
// SAVE EDITED MESSAGE
// =====================================================

const handleSaveEdit = async (messageId) => {
  const updatedText = editText.trim();

  if (!updatedText) {
    alert("Message cannot be empty.");
    return;
  }

  const token = sessionStorage.getItem("token");

  if (!token) {
    router.push("/");
    return;
  }

  try {
    setSavingEdit(true);

    const updatedMessage = await editMessage(
      token,
      messageId,
      updatedText
    );

    setMessages((previousMessages) =>
      previousMessages.map((msg) =>
        String(msg.id) === String(messageId)
          ? {
              ...msg,
              message: updatedMessage.message,
            }
          : msg
      )
    );

    handleCancelEdit();

  } catch (error) {
    console.error("Failed to edit message:", error);
    alert(error.message || "Failed to edit message.");
  } finally {
    setSavingEdit(false);
  }
};


// =====================================================
// DELETE MESSAGE
// =====================================================

const handleDeleteMessage = async (messageId) => {
  const confirmed = window.confirm(
    "Are you sure you want to delete this message?"
  );

  if (!confirmed) return;

  const token = sessionStorage.getItem("token");

  if (!token) {
    router.push("/");
    return;
  }

  try {
    setDeletingMessageId(messageId);

    await deleteMessage(token, messageId);

    setMessages((previousMessages) =>
      previousMessages.filter(
        (msg) => String(msg.id) !== String(messageId)
      )
    );

  } catch (error) {
    console.error("Failed to delete message:", error);
    alert(error.message || "Failed to delete message.");
  } finally {
    setDeletingMessageId(null);
  }
};

// =====================================================
// DELETE FILE MESSAGE
// =====================================================

const handleDeleteFileMessage = async (messageId) => {
  const confirmed = window.confirm(
    "Remove this attachment from the chat? The file will remain in Google Drive."
  );

  if (!confirmed) return;

  const token = sessionStorage.getItem("token");

  if (!token) {
    router.push("/");
    return;
  }

  try {
    setDeletingMessageId(messageId);

    await deleteFileMessage(token, messageId);

    setMessages((previousMessages) =>
      previousMessages.filter(
        (msg) => String(msg.id) !== String(messageId)
      )
    );

  } catch (error) {
    console.error("Failed to remove attachment:", error);
    alert(error.message || "Failed to remove attachment.");
  } finally {
    setDeletingMessageId(null);
  }
};

  // =====================================================
  // SELECT FILE
  // =====================================================

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const MAX_FILE_SIZE = 50 * 1024 * 1024;

    if (file.size === 0) {
      alert("Cannot upload an empty file.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      alert("File size cannot exceed 50 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  // =====================================================
  // SEND FILE
  // =====================================================

  const handleSendFile = async () => {
    if (!selectedFile || !selectedChat) return;

    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/");
      return;
    }

    try {
      setUploadingFile(true);

      await sendMessage(
        token,
        selectedChat.chat_id,
        "",
        selectedFile
      );

      // Backend broadcasts the uploaded file message
      // through WebSocket, including to the sender.
      // The automatic media effect loads the sender's
      // image/video when the message arrives.

      setSelectedFile(null);

      const fileInput = document.getElementById("file-input");

      if (fileInput) {
        fileInput.value = "";
      }
    } catch (error) {
      console.error("File upload failed:", error);

      alert(error.message || "File upload failed.");
    } finally {
      setUploadingFile(false);
    }
  };

  // =====================================================
  // DOWNLOAD FILE - RECEIVER MANUAL DOWNLOAD
  // =====================================================

  const handleDownloadFile = async (
    fileId,
    fileName,
    mimeType
  ) => {
    if (!fileId) {
      alert("File ID is missing.");
      return;
    }

    const id = String(fileId);

    if (loadingDownloads[id]) return;

    const token = sessionStorage.getItem("token");

    if (!token) {
      router.push("/");
      return;
    }

    try {
      setLoadingDownloads((previous) => ({
        ...previous,
        [id]: true,
      }));

      // File is fetched only after receiver clicks Download.
      const blob = await downloadFile(
  token,
  fileId,
  (progress) => {
    setDownloadProgress((previous) => ({
      ...previous,
      [id]: progress,
    }));
  }
);

      // Create temporary URL from downloaded content.
      const url = URL.createObjectURL(blob);

      // Download to device.
      const link = document.createElement("a");

      link.href = url;
      link.download = fileName || "download";

      document.body.appendChild(link);
      link.click();
      link.remove();

      const isMedia =
        mimeType?.startsWith("image/") ||
        mimeType?.startsWith("video/") ||
        mimeType?.startsWith("audio/");

      if (isMedia) {
        // Keep downloaded media URL in memory for preview.
        // Do not replace an existing preview URL.
        if (mediaUrlsRef.current[id]) {
          URL.revokeObjectURL(url);
        } else {
          mediaUrlsRef.current[id] = url;

          setMediaUrls((previous) => ({
            ...previous,
            [id]: url,
          }));
        }
      } else {
        // Documents are downloaded without preview.
        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
      }

      setDownloadedFiles((previous) => ({
        ...previous,
        [id]: true,
      }));
    } catch (error) {
      console.error("Download failed:", error);
      alert("Failed to download file.");
    } finally {
  setLoadingDownloads((previous) => ({
    ...previous,
    [id]: false,
  }));

  setDownloadProgress((previous) => ({
    ...previous,
    [id]: null,
  }));
}
  };

  // =====================================================
  // SEND MESSAGE WITH ENTER
  // =====================================================

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const handleLogout = () => {
    if (websocketRef.current) {
      const websocket = websocketRef.current;

      websocketRef.current = null;

      if (
        websocket.readyState === WebSocket.OPEN ||
        websocket.readyState === WebSocket.CONNECTING
      ) {
        websocket.close();
      }
    }

    sessionStorage.removeItem("token");

    router.push("/");
  };

  const formatFileSize = (bytes) => {
  if (!bytes) return "0 KB";

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

  // =====================================================
  // UI
  // =====================================================

  return (
    <main className="chat-container">

      {/* SIDEBAR */}

      <aside className="chat-sidebar">

        <div className="sidebar-header">
          <h2>ChatApp</h2>

          <button onClick={handleLogout}>
            Logout
          </button>
        </div>

        <div style={{ padding: "12px", borderBottom: "1px solid #eee" }}>
  <button
    type="button"
    onClick={() => {
      setShowUsernameForm(!showUsernameForm);
      setUsernameError("");
    }}
  >
    Change Username
  </button>

  {showUsernameForm && (
    <form onSubmit={handleChangeUsername} style={{ marginTop: "12px" }}>
      <p style={{ marginBottom: "8px" }}>
        Current username: <strong>{username}</strong>
      </p>

      <input
        type="text"
        placeholder="Enter new username"
        value={newUsername}
        onChange={(e) => setNewUsername(e.target.value)}
        minLength={3}
        maxLength={50}
        required
        style={{ width: "100%", padding: "8px" }}
      />

      {usernameError && (
        <p style={{ color: "red", fontSize: "12px" }}>
          {usernameError}
        </p>
      )}

      <button
        type="submit"
        disabled={usernameLoading}
        style={{ marginTop: "8px" }}
      >
        {usernameLoading ? "Updating..." : "Save Username"}
      </button>
    </form>
  )}
</div>

{/* DELETE ACCOUNT */}

<div
  style={{
    padding: "12px",
    borderBottom: "1px solid #eee",
  }}
>
  <button
    type="button"
    onClick={() => {
      setShowDeleteAccount(!showDeleteAccount);
      setDeleteAccountError("");
      setDeletePassword("");
    }}
    style={{
      color: "#dc2626",
      border: "1px solid #dc2626",
      background: "transparent",
      padding: "8px 12px",
      borderRadius: "6px",
      cursor: "pointer",
    }}
  >
    Delete Account
  </button>

  {showDeleteAccount && (
    <form
      onSubmit={handleDeleteAccount}
      style={{ marginTop: "12px" }}
    >
      <p style={{ color: "#dc2626", fontSize: "13px" }}>
        Permanently delete your account. This action cannot
        be undone.
      </p>

      <input
        type="password"
        placeholder="Enter your current password"
        value={deletePassword}
        onChange={(e) => setDeletePassword(e.target.value)}
        required
        style={{
          width: "100%",
          padding: "9px",
          marginTop: "10px",
          boxSizing: "border-box",
        }}
      />

      {deleteAccountError && (
        <p style={{ color: "red", fontSize: "12px" }}>
          {deleteAccountError}
        </p>
      )}

      <button
        type="submit"
        disabled={deleteAccountLoading || !deletePassword}
        style={{
          marginTop: "10px",
          background: "#dc2626",
          color: "white",
          border: "none",
          padding: "9px 12px",
          borderRadius: "6px",
          cursor: "pointer",
        }}
      >
        {deleteAccountLoading
          ? "Deleting Account..."
          : "Permanently Delete"}
      </button>

      <button
        type="button"
        onClick={() => {
          setShowDeleteAccount(false);
          setDeletePassword("");
          setDeleteAccountError("");
        }}
        disabled={deleteAccountLoading}
        style={{ marginLeft: "8px" }}
      >
        Cancel
      </button>
    </form>
  )}
</div>


{/* USER SEARCH */}

<div style={{ padding: "12px" }}>
  <input
    type="text"
    placeholder="Search username..."
    value={searchTerm}
    onChange={(e) => setSearchTerm(e.target.value)}
    style={{
      width: "100%",
      padding: "11px",
      border: "1px solid #ddd",
      borderRadius: "8px",
      outline: "none",
    }}
  />

  {searchTerm.trim() !== "" && (
    <div
      style={{
        marginTop: "10px",
        background: "#fff",
        borderRadius: "8px",
        maxHeight: "220px",
        overflowY: "auto",
      }}
    >
      {searchingUsers ? (
        <p style={{ padding: "12px", color: "#777" }}>
          Searching...
        </p>
      ) : searchResults.length === 0 ? (
        <p style={{ padding: "12px", color: "#777" }}>
          No users found.
        </p>
      ) : (
        searchResults.map((user) => (
          <div
            key={user.id}
            onClick={() => handleStartChat(user)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "12px",
              cursor: "pointer",
              borderBottom: "1px solid #eee",
            }}
          >
            <div className="avatar">
              {user.username.charAt(0).toUpperCase()}
            </div>

            <div style={{ flex: 1 }}>
              <strong>{user.username}</strong>
              <p style={{ fontSize: "12px", color: "#777" }}>
                Start conversation
              </p>
            </div>

            <button
              type="button"
              disabled={creatingChatId === user.id}
              onClick={(e) => {
                e.stopPropagation();
                handleStartChat(user);
              }}
            >
              {creatingChatId === user.id
                ? "Opening..."
                : "Chat"}
            </button>
          </div>
        ))
      )}
    </div>
  )}
</div>


        <div className="chat-list">

          {chats.length === 0 ? (
            <p style={{ padding: "20px", color: "#777" }}>
              No chats yet
            </p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.chat_id}
                className="chat-item"
                onClick={() => {
                  setSelectedChat(chat);
                  setMessages([]);
                  setSelectedFile(null);
                }}
                style={{
                  backgroundColor:
                    selectedChat?.chat_id === chat.chat_id
                      ? "#f0f2f5"
                      : "transparent",
                }}
              >
                <div className="avatar">
                  {chat.username.charAt(0).toUpperCase()}
                </div>

                <div>
                  <h3>{chat.username}</h3>
                  <p>Click to open chat</p>
                </div>
              </div>
            ))
          )}

        </div>
      </aside>

      {/* MAIN CHAT */}

      <section className="chat-main">

        {selectedChat ? (
          <>

            {/* CHAT HEADER */}

            <header className="chat-header">

              <div className="avatar">
                {selectedChat.username.charAt(0).toUpperCase()}
              </div>

              <div>
                <h2>{selectedChat.username}</h2>

                <p
                  style={{
                    color: isOnline ? "green" : "#777",
                    fontSize: "13px",
                    marginTop: "3px",
                  }}
                >
                  {isOnline ? "🟢 Online" : "⚫ Offline"}
                </p>
              </div>

            </header>

            {/* MESSAGES */}

            <div className="messages">

              {loadingMessages ? (
                <div className="empty-message">
                  <p>Loading messages...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="empty-message">
                  <h2>Start a conversation</h2>

                  <p>
                    Send a message to {selectedChat.username}.
                  </p>
                </div>
              ) : (

                <div className="message-scroll">

                  {messages.map((msg) => {
                    const ownMessage = isOwnMessage(msg);

                    const isFileMessage =
                      msg.message_type !== "text" ||
                      Boolean(msg.file_id);

                    const fileId = String(msg.file_id || "");

                    const mimeType = msg.mime_type || "";

                    const mediaUrl = mediaUrls[fileId];

                    const isImage = mimeType.startsWith("image/");
                    const isVideo = mimeType.startsWith("video/");
                    const isAudio = mimeType.startsWith("audio/");

                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: "flex",
                          justifyContent: ownMessage
                            ? "flex-end"
                            : "flex-start",
                          marginBottom: "10px",
                        }}
                      >

                        <div
                          style={{
                            maxWidth: "70%",
                            padding: "10px 14px",
                            borderRadius: "12px",
                            backgroundColor: ownMessage
                              ? "#0070f3"
                              : "#e5e5e5",
                            color: ownMessage ? "white" : "black",
                            overflowWrap: "anywhere",
                          }}
                        >

                          {/* SENDER NAME */}

                          {!ownMessage && (
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: "bold",
                                marginBottom: "4px",
                              }}
                            >
                              {msg.sender_username}
                            </div>
                          )}

                          {/* FILE MESSAGE */}

                          {isFileMessage ? (
  <div>
    {/* IMAGE PREVIEW */}
    {isImage && mediaUrl && (
      <img
        src={mediaUrl}
        alt={msg.file_name || "Shared image"}
        style={{
          maxWidth: "100%",
          maxHeight: "300px",
          objectFit: "contain",
          borderRadius: "8px",
          marginBottom: "8px",
          display: "block",
        }}
      />
    )}

    {/* VIDEO PREVIEW */}
    {isVideo && mediaUrl && (
      <video
        src={mediaUrl}
        controls
        preload="none"
        style={{
          maxWidth: "100%",
          maxHeight: "300px",
          borderRadius: "8px",
          marginBottom: "8px",
          display: "block",
        }}
      />
    )}

    {/* AUDIO PREVIEW */}
    {isAudio && mediaUrl && (
      <audio
        src={mediaUrl}
        controls
        preload="none"
        style={{
          maxWidth: "100%",
          marginBottom: "8px",
          display: "block",
        }}
      />
    )}

    {/* FILE INFORMATION */}
    <div style={{ marginBottom: "8px" }}>
      📎 <strong>{msg.file_name || "Attachment"}</strong>
    </div>

    {msg.file_size != null && (
      <div style={{ fontSize: "11px", opacity: 0.8 }}>
        {formatFileSize(msg.file_size)}
      </div>
    )}

    {/* RECEIVER DOWNLOAD BUTTON */}
    {!ownMessage && !downloadedFiles[fileId] && (
      <div style={{ marginTop: "12px", textAlign: "center" }}>
        <button
          type="button"
          onClick={() =>
            handleDownloadFile(
              msg.file_id,
              msg.file_name,
              mimeType
            )
          }
          disabled={loadingDownloads[fileId]}
          style={{
            width: "48px",
            height: "48px",
            borderRadius: "50%",
            border: "none",
            background: "#008069",
            color: "white",
            cursor: "pointer",
          }}
        >
          {loadingDownloads[fileId]
            ? downloadProgress[fileId]?.percentage != null
              ? `${downloadProgress[fileId].percentage}%`
              : "↓"
            : "↓"}
        </button>

        {loadingDownloads[fileId] && (
          <div style={{ width: "120px", margin: "8px auto" }}>
            <div
              style={{
                height: "5px",
                background: "#d1d5db",
                borderRadius: "5px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width:
                    downloadProgress[fileId]?.percentage != null
                      ? `${downloadProgress[fileId].percentage}%`
                      : "100%",
                  background: "#008069",
                }}
              />
            </div>

            <span style={{ fontSize: "10px" }}>
              {formatFileSize(
                downloadProgress[fileId]?.downloaded || 0
              )} downloaded
            </span>
          </div>
        )}

        {!loadingDownloads[fileId] && (
          <div style={{ fontSize: "11px" }}>
            {formatFileSize(msg.file_size)}
          </div>
        )}
      </div>
    )}

    {/* DOWNLOADED INDICATOR */}
    {!ownMessage && downloadedFiles[fileId] && (
      <div
        style={{
          marginTop: "8px",
          fontSize: "12px",
          color: "#16a34a",
          fontWeight: "bold",
        }}
      >
        ✓ Downloaded
      </div>
    )}

    {/* DELETE FILE - SENDER ONLY */}
    {ownMessage && (
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "10px" }}>
        <button
          type="button"
          onClick={() => handleDeleteFileMessage(msg.id)}
          disabled={deletingMessageId === msg.id}
          style={{
            background: "transparent",
            color: "white",
            border: "1px solid rgba(255,255,255,0.5)",
            borderRadius: "6px",
            padding: "5px 12px",
            fontSize: "12px",
            cursor: "pointer",
            opacity: deletingMessageId === msg.id ? 0.6 : 1,
          }}
        >
          {deletingMessageId === msg.id ? "Deleting..." : "Delete"}
        </button>
      </div>
    )}
  </div>
) : (

  editingMessageId === msg.id ? (
    <div style={{ minWidth: "220px" }}>
      <textarea
        value={editText}
        onChange={(e) => setEditText(e.target.value)}
        rows={3}
        style={{
          width: "100%",
          padding: "8px",
          borderRadius: "6px",
          border: "1px solid #ccc",
          resize: "vertical",
          color: "#222",
          background: "#fff",
          boxSizing: "border-box",
        }}
      />

      <div
        style={{
          display: "flex",
          gap: "8px",
          marginTop: "8px",
        }}
      >
        <button
          type="button"
          onClick={() => handleSaveEdit(msg.id)}
          disabled={savingEdit}
        >
          {savingEdit ? "Saving..." : "Save"}
        </button>

        <button
          type="button"
          onClick={handleCancelEdit}
          disabled={savingEdit}
        >
          Cancel
        </button>
      </div>
    </div>
  ) : (
    <div>{msg.message}</div>
  )
)}

                          {/* TIME */}

                          <div
                            style={{
                              fontSize: "10px",
                              marginTop: "5px",
                              opacity: 0.7,
                            }}
                          >
                            {new Date(msg.created_at).toLocaleString()}
                          </div>

                          {/* EDIT AND DELETE BUTTONS - OWN TEXT MESSAGES ONLY */}

{ownMessage && !isFileMessage && (
  <div
    style={{
      display: "flex",
      justifyContent: "flex-end",
      gap: "12px",
      marginTop: "8px",
    }}
  >
    <button
      type="button"
      onClick={() => handleEditMessage(msg)}
      disabled={
        editingMessageId !== null ||
        deletingMessageId !== null
      }
      style={{
        border: "none",
        background: "transparent",
        color: "white",
        cursor: "pointer",
        fontSize: "12px",
      }}
    >
      Edit
    </button>

    <button
      type="button"
      onClick={() => handleDeleteMessage(msg.id)}
      disabled={
        editingMessageId !== null ||
        deletingMessageId === msg.id
      }
      style={{
        border: "none",
        background: "transparent",
        color: "white",
        cursor: "pointer",
        fontSize: "12px",
      }}
    >
      {deletingMessageId === msg.id ? "Deleting..." : "Delete"}
    </button>
  </div>
)}

                        </div>
                      </div>
                    );
                  })}
                  <div ref={messageEndRef} />

                </div>
              )}

            </div>

            {/* SELECTED FILE PREVIEW */}

            {selectedFile && (
              <div
                style={{
                  padding: "10px 15px",
                  background: "#f5f5f5",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                }}
              >

                <div style={{ overflow: "hidden" }}>
                  <strong>📎 {selectedFile.name}</strong>

                  <div
                    style={{
                      fontSize: "12px",
                      color: "#666",
                    }}
                  >
                    {(
                      selectedFile.size / (1024 * 1024)
                    ).toFixed(2)} MB
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);

                      const input =
                        document.getElementById("file-input");

                      if (input) {
                        input.value = "";
                      }
                    }}
                    disabled={uploadingFile}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSendFile}
                    disabled={uploadingFile}
                  >
                    {uploadingFile ? "Uploading..." : "Send File"}
                  </button>

                </div>
              </div>
            )}

            {/* MESSAGE INPUT */}

            <div className="message-input">

              <input
                id="file-input"
                type="file"
                accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
                style={{ display: "none" }}
                onChange={handleFileSelect}
              />

              <button
                type="button"
                onClick={() =>
                  document.getElementById("file-input")?.click()
                }
                disabled={uploadingFile || sendingMessage}
                title="Attach a file"
              >
                📎
              </button>

              <input
                type="text"
                placeholder="Type a message..."
                value={messageText}
                onChange={(event) =>
                  setMessageText(event.target.value)
                }
                onKeyDown={handleKeyDown}
                disabled={sendingMessage || uploadingFile}
              />

              <button
                onClick={handleSendMessage}
                disabled={
                  sendingMessage ||
                  uploadingFile ||
                  !messageText.trim()
                }
              >
                {sendingMessage ? "Sending..." : "Send"}
              </button>

            </div>

          </>
        ) : (
          <div className="messages">
            <div className="empty-message">
              <h2>No chat selected</h2>
              <p>Select a chat to start messaging.</p>
            </div>
          </div>
        )}

      </section>
    </main>
  );
}
