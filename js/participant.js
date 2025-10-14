// ✅ participant.js 전체 코드 (기존 로직 + missionActive 대응 room.html 연동용)
document.addEventListener("DOMContentLoaded", async () => {
  // 전역 테마 로드
  try {
    const theme = await callAPI("/theme", "GET");
    if (theme.halloweenActive === true) {
      document.body.classList.add('halloween-theme');
      // 할로윈 테마일 때 제목 변경
      const titleElement = document.querySelector('.app-title');
      if (titleElement) {
        titleElement.innerHTML = '🎃 Halloween 🎃<br>👻 Party 👻';
        titleElement.style.textAlign = 'center';
        titleElement.style.lineHeight = '1.2';
        titleElement.style.whiteSpace = 'nowrap';
        titleElement.style.wordBreak = 'keep-all';
        titleElement.style.fontSize = '48px';
        titleElement.style.padding = '0 20px';
        titleElement.style.boxSizing = 'border-box';
        titleElement.style.display = 'flex';
        titleElement.style.flexDirection = 'column';
        titleElement.style.justifyContent = 'center';
        titleElement.style.alignItems = 'center';
        titleElement.style.height = 'auto';
        titleElement.style.minHeight = '120px';
      }
    }
  } catch (e) {
    console.warn("전역 테마 로드 실패", e);
  }
  
  const roomListDiv = document.getElementById("roomList");
  const joinForm = document.getElementById("joinForm");
  const resultDiv = document.getElementById("result");
  const extraFields = document.getElementById("extraFields");
  let selectedRoomId = null;

  const val = (v) => (v && typeof v === "object" && "S" in v ? v.S : v);
  const get = (obj, key) => val(obj?.[key]);
  const stripRoomPrefix = (s) => (s ? s.replace(/^ROOM#/, "") : s);
  const fmtTime = (s) => {
    const t = get({ s }, "s") || s;
    if (!t) return "";
    const d = new Date(t);
    if (isNaN(d.getTime())) return t;
    return d.toISOString().slice(0, 19).replace("T", " ");
  };

  // 🔹 방 목록 불러오기
  try {
    const rooms = await callAPI("/rooms", "GET");
    roomListDiv.innerHTML = "";

    if (!Array.isArray(rooms) || rooms.length === 0) {
      roomListDiv.innerHTML = `<p>현재 공개된 방이 없습니다.</p>`;
    } else {
      rooms.forEach((item) => {
        const pk = get(item, "PK");
        const id = get(item, "id") || stripRoomPrefix(pk) || "";
        const title = get(item, "title") || get(item, "name") || "제목없음";
        const createdAt = fmtTime(get(item, "createdAt"));

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "room-item";
        btn.dataset.id = id;
        btn.textContent = title;

        btn.onclick = () => {
          selectedRoomId = id;
          document
            .querySelectorAll(".room-item")
            .forEach((b) => b.classList.remove("selected"));
          btn.classList.add("selected");
          
          // 방 선택 시 빨간 테두리 + 에러 메시지 제거
          if (roomListDiv) {
            roomListDiv.style.border = "";
            roomListDiv.style.padding = "";
          }
          const roomError = document.getElementById("roomError");
          if (roomError) roomError.style.display = "none";
        };

        roomListDiv.appendChild(btn);
      });
    }
  } catch (err) {
    console.error(err);
    roomListDiv.textContent = "방 목록을 불러오는 중 오류가 발생했습니다.";
  }

  // 방 목록 새로고침 함수
  async function refreshRoomList() {
    try {
      const rooms = await callAPI("/rooms", "GET");
      roomListDiv.innerHTML = "";

      if (!Array.isArray(rooms) || rooms.length === 0) {
        roomListDiv.innerHTML = `<p>현재 공개된 방이 없습니다.</p>`;
        return;
      }

      const currentSelectedRoomId = selectedRoomId;

      rooms.forEach((item) => {
        const pk = get(item, "PK");
        const id = get(item, "id") || stripRoomPrefix(pk) || "";
        const title = get(item, "title") || get(item, "name") || "제목없음";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "room-item";
        btn.dataset.id = id;
        btn.textContent = title;

        // 이전에 선택했던 방이면 다시 선택 상태로
        if (id === currentSelectedRoomId) {
          btn.classList.add("selected");
        }

        btn.onclick = () => {
          selectedRoomId = id;
          document.querySelectorAll(".room-item").forEach((b) => b.classList.remove("selected"));
          btn.classList.add("selected");
          
          if (roomListDiv) {
            roomListDiv.style.border = "";
            roomListDiv.style.padding = "";
          }
          const roomError = document.getElementById("roomError");
          if (roomError) roomError.style.display = "none";
        };

        roomListDiv.appendChild(btn);
      });
    } catch (err) {
      console.error("방 목록 새로고침 실패:", err);
    }
  }

  // 30초마다 방 목록 폴링
  setInterval(() => {
    console.log("🔄 참여자 페이지 폴링: 방 목록 업데이트 중...");
    refreshRoomList();
  }, 30000);

  // 탭 포커스 시 즉시 새로고침
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      console.log("👀 참여자 페이지 탭 포커스 - 방 목록 새로고침");
      refreshRoomList();
    }
  });

  // 🔸 프로필 사진 미리보기
  const profileInput = document.getElementById('profileImage');
  if (profileInput) {
    profileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        // 파일명 표시
        const fileNameEl = document.getElementById('selectedFileName');
        if (fileNameEl) {
          fileNameEl.textContent = `✅ ${file.name}`;
          fileNameEl.style.color = '#48bb78';
          fileNameEl.style.fontWeight = '600';
        }
        
        // 미리보기
        const reader = new FileReader();
        reader.onload = (event) => {
          document.getElementById('profilePreviewImg').src = event.target.result;
          document.getElementById('profilePreview').style.display = 'block';
        };
        reader.readAsDataURL(file);
        
        // 빨간 테두리 + 에러 메시지 제거
        profileInput.style.border = "";
        const profileError = document.getElementById("profileError");
        if (profileError) profileError.style.display = "none";
      }
    });
  }

  // 🔸 입력 시 빨간 테두리 + 에러 메시지 제거
  const participantNameInput = document.getElementById('participantName');
  if (participantNameInput) {
    participantNameInput.addEventListener('input', () => {
      participantNameInput.style.border = "";
      const nicknameError = document.getElementById("nicknameError");
      if (nicknameError) nicknameError.style.display = "none";
    });
  }

  const phoneInput = document.getElementById('phone');
  if (phoneInput) {
    phoneInput.addEventListener('input', () => {
      phoneInput.style.border = "";
      const phoneError = document.getElementById("phoneError");
      if (phoneError) phoneError.style.display = "none";
    });
  }

  // 성별 버튼 클릭 시 빨간 테두리 제거는 아래 이벤트 리스너에서 처리

  // 🔸 성별 버튼 클릭 이벤트
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("gender-btn")) {
      // 모든 성별 버튼에서 selected 클래스 제거 + 빨간 테두리 제거
      document.querySelectorAll(".gender-btn").forEach(btn => {
        btn.classList.remove("selected");
        btn.style.border = "";
      });
      
      // 클릭된 버튼에 selected 클래스 추가
      e.target.classList.add("selected");
      
      // hidden input에 값 설정
      const genderInput = document.getElementById("gender");
      if (genderInput) {
        genderInput.value = e.target.dataset.gender;
      }
      
      // 에러 메시지 제거
      const genderError = document.getElementById("genderError");
      if (genderError) genderError.style.display = "none";
    }
  });

  // S3 업로드 함수
  async function uploadProfileToS3(file, roomId, phone) {
    const filename = `profile/${roomId}/${phone}_${Date.now()}.jpg`;
    const contentType = file.type || 'image/jpeg';
    const query = `/upload-url?type=profile&roomId=${roomId}&phone=${phone}&filename=${encodeURIComponent(filename)}&contentType=${encodeURIComponent(contentType)}`;
    const res = await callAPI(query, "GET");
    const { uploadUrl, fileUrl } = res;
    
    // S3에 직접 업로드
    const uploadResponse = await fetch(uploadUrl, { 
      method: "PUT", 
      body: file,
      headers: {
        "Content-Type": contentType
      }
    });
    
    if (!uploadResponse.ok) {
      throw new Error(`S3 업로드 실패: ${uploadResponse.status}`);
    }
    
    return fileUrl;
  }

  // 🔸 참여 제출
  joinForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const phone = document.getElementById("phone")?.value?.trim();
    const nickname = document.getElementById("participantName")?.value?.trim();
    const gender = document.getElementById("gender")?.value;
    const profileInput = document.getElementById("profileImage");

    if (!selectedRoomId) {
      // 방 목록 영역에 빨간 테두리 + 에러 메시지
      if (roomListDiv) {
        roomListDiv.style.border = "2px solid #e53e3e";
        roomListDiv.style.borderRadius = "8px";
        roomListDiv.style.padding = "8px";
      }
      const roomError = document.getElementById("roomError");
      if (roomError) roomError.style.display = "block";
      return;
    }
    if (!phone) {
      // 전화번호 입력 필드 빨간 테두리 + 에러 메시지
      const phoneInput = document.getElementById("phone");
      if (phoneInput) {
        phoneInput.style.border = "2px solid #e53e3e";
      }
      const phoneError = document.getElementById("phoneError");
      if (phoneError) phoneError.style.display = "block";
      return;
    }

    const payload = { roomId: selectedRoomId, phone };
    
    // 신규 참여자인 경우 닉네임, 성별, 프로필 사진 필수 체크
    console.log("🔍 extraFields 상태:", extraFields?.style.display);
    console.log("🔍 입력값:", { nickname, gender, hasFile: profileInput?.files?.length > 0 });
    
    if (extraFields && extraFields.style.display !== "none") {
      if (!nickname) {
        document.getElementById("participantName").style.border = "2px solid #e53e3e";
        const nicknameError = document.getElementById("nicknameError");
        if (nicknameError) nicknameError.style.display = "block";
        return;
      }
      if (!gender) {
        document.querySelectorAll(".gender-btn").forEach(btn => {
          btn.style.border = "2px solid #e53e3e";
        });
        const genderError = document.getElementById("genderError");
        if (genderError) genderError.style.display = "block";
        return;
      }
      if (!profileInput || profileInput.files.length === 0) {
        if (profileInput) {
          profileInput.style.border = "2px solid #e53e3e";
        }
        const profileError = document.getElementById("profileError");
        if (profileError) profileError.style.display = "block";
        return;
      }
      
      // 테두리 + 에러 메시지 초기화
      document.getElementById("participantName").style.border = "";
      document.querySelectorAll(".gender-btn").forEach(btn => {
        btn.style.border = "";
      });
      if (profileInput) profileInput.style.border = "";
      
      const nicknameError = document.getElementById("nicknameError");
      const genderError = document.getElementById("genderError");
      const profileError = document.getElementById("profileError");
      if (nicknameError) nicknameError.style.display = "none";
      if (genderError) genderError.style.display = "none";
      if (profileError) profileError.style.display = "none";
      
      payload.nickname = nickname;
      payload.gender = gender;
      
      // 프로필 사진 업로드
      const file = profileInput.files[0];
      try {
        console.log("📸 프로필 사진 업로드 중...");
        const profileImageUrl = await uploadProfileToS3(file, selectedRoomId, phone);
        console.log("✅ 프로필 사진 업로드 완료:", profileImageUrl);
        payload.profileImageUrl = profileImageUrl;
      } catch (err) {
        console.error("프로필 사진 업로드 실패:", err);
        return;
      }
    }

    try {
      const res = await callAPI("/join", "POST", payload);
      console.log("[join response]", res);

      if (res.isNew) {
        if (extraFields) extraFields.style.display = "block";
        return;
      }

      const roomId = res.roomId || selectedRoomId;
      const code = res.code || "";
      const nick = res.nickname || "";

      // 페이지 이동
      const query = `room.html?roomId=${encodeURIComponent(
        roomId
      )}&phone=${encodeURIComponent(phone)}&code=${encodeURIComponent(
        code
      )}&nickname=${encodeURIComponent(nick)}`;
      window.location.href = query;
    } catch (err) {
      console.error(err);
    }
  });
});