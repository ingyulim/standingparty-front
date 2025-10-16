function showToast(message, type = 'success') {
  const existingToast = document.querySelector('.toast');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.style.cssText = `
    position: fixed;
    bottom: 30px;
    left: 50%;
    transform: translateX(-50%);
    background: ${type === 'success' ? 'linear-gradient(135deg, #4CAF50 0%, #45a049 100%)' : 'linear-gradient(135deg, #f44336 0%, #d32f2f 100%)'};
    color: white;
    padding: 16px 24px;
    border-radius: 12px;
    font-size: 16px;
    font-weight: 600;
    z-index: 10000;
    opacity: 0;
    transition: opacity 0.3s ease;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    text-align: center;
    max-width: 90vw;
    word-wrap: break-word;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.style.opacity = '1', 10);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(location.search);
  const roomId = params.get("roomId");
  const phone = params.get("phone");
  const code = params.get("code");
  const nickname = params.get("nickname");

  if (!roomId || !phone || !code || !nickname) {
    showToast("방 정보가 없습니다. participant.html에서 다시 입장해주세요.", "error");
    setTimeout(() => location.href = "participant.html", 2000);
    return;
  }

  document.getElementById("userInfo").textContent = `✨ ${nickname} (#${code}) 로 입장`;
  window.currentUserCode = code;
  
  // 미션 탭 푸터에 본인 코드 표시
  const myCodeDisplay = document.getElementById("myCodeDisplay");
  if (myCodeDisplay) {
    myCodeDisplay.textContent = code;
  }

  let missionActive = false;
  let bingoActive = false;
  let voteActive = false;
  let voteExpiresAt = null;
  let liarActive = false;
  let shopActive = false;
  
  // 전역 테마 로드
  try {
    const theme = await callAPI("/theme", "GET");
    if (theme.halloweenActive === true) {
      document.body.classList.add('halloween-theme');
    }
  } catch (e) {
    console.warn("전역 테마 로드 실패", e);
  }
  
  try {
    const rooms = await callAPI("/rooms", "GET");
    const currentRoom = rooms.find(r => (r.id || r.roomId) === roomId);
    if (currentRoom) {
      document.getElementById("roomTitle").textContent = currentRoom.title || "Standing Party";
      missionActive = currentRoom.missionActive === true || currentRoom.missionActive === "true";
      bingoActive = currentRoom.bingoActive === true || currentRoom.bingoActive === "true";
      liarActive = currentRoom.liarActive === true || currentRoom.liarActive === "true";
      shopActive = currentRoom.shopActive === true || currentRoom.shopActive === "true";
    }
  } catch (e) {
    console.warn("방 정보 불러오기 실패", e);
  }

  // 투표 상태는 별도 API로 확인 (VOTE_META)
  let voteExpired = false;
  try {
    const voteMeta = await callAPI(`/vote/meta?roomId=${roomId}`, "GET");
    voteActive = voteMeta.voteActive === true;
    voteExpiresAt = voteMeta.expiresAt;
    
    // 만료시간이 지났는지 확인 (투표는 막지만 결과는 계속 표시)
    if (voteActive && voteExpiresAt) {
      const now = new Date();
      const expires = new Date(voteExpiresAt);
      if (now > expires) {
        voteExpired = true;
        console.log("⏰ 투표 시간이 만료되었습니다. (결과는 계속 표시)");
      }
    }
  } catch (e) {
    console.warn("투표 메타 정보 불러오기 실패", e);
    voteActive = false;
  }

  window.currentMissionActive = missionActive;
  window.currentBingoActive = bingoActive;
  window.currentVoteActive = voteActive;
  window.currentVoteExpiresAt = voteExpiresAt;
  window.currentVoteExpired = voteExpired;
  window.currentLiarActive = liarActive;
  window.currentShopActive = shopActive;

  if (missionActive) {
    document.getElementById("missionsTabBtn").style.display = "inline-block";
    loadMissions();
  } else {
    document.getElementById("missionsTabBtn").remove();
    document.getElementById("tab-missions").remove();
  }

  if (bingoActive) {
    document.getElementById("bingoTabBtn").style.display = "inline-block";
    loadBingo();
  } else {
    document.getElementById("bingoTabBtn").remove();
    document.getElementById("tab-bingo").remove();
  }

  if (shopActive) {
    document.getElementById("shopTabBtn").style.display = "inline-block";
    loadShop();
  } else {
    const shopTab = document.getElementById("shopTabBtn");
    const shopSection = document.getElementById("tab-shop");
    if (shopTab) shopTab.remove();
    if (shopSection) shopSection.remove();
  }

  // 투표 활성화 여부에 따라 투표 섹션 표시/숨김
  if (!voteActive) {
    const voteSection = document.getElementById("voteSection");
    if (voteSection) {
      voteSection.style.display = "none";
    }
  } else {
    // 투표 제목 표시/숨김 (투표 진행 중에만)
    const voteTitle = document.getElementById("voteTitle");
    if (voteTitle) {
      if (voteActive && !voteExpired) {
        voteTitle.style.display = "block";
      } else {
        voteTitle.style.display = "none";
      }
    }
    
    // 투표 마감시간 표시 및 카운트다운
    if (voteExpiresAt) {
      const deadlineEl = document.getElementById("voteDeadlineInfo");
      if (deadlineEl) {
        const expires = new Date(voteExpiresAt);
        
        if (voteExpired) {
          const formatted = expires.toLocaleString('ko-KR', { 
            month: 'long', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit' 
          });
          deadlineEl.textContent = `🔒 투표 마감됨 (${formatted})`;
          deadlineEl.style.color = '#ff6b6b';
          deadlineEl.style.fontWeight = 'bold';
        } else {
          // 카운트다운 시작
          startVoteCountdown(expires, deadlineEl);
        }
      }
    }
  }

  // loadParticipants(); // 페이지 끝에서 호출
  
  if (voteActive) {
    loadMyHeartCount();
  }

  // 라이어 게임 활성화 시 표시 (투표가 마감되었거나, 투표 비활성화 상태일 때)
  if (liarActive && (!voteActive || voteExpired)) {
    loadLiarGame();
  }

  // ✅ 주기적 폴링 (30초마다 방 상태 확인)
  let pollInterval = setInterval(async () => {
    try {
      // 현재 탭과 스크롤 위치 저장
      const currentActiveTab = document.querySelector('.tab-btn.active')?.id;
      const currentScrollTop = window.pageYOffset || document.documentElement.scrollTop;
      
      await checkRoomStatusAndUpdate();
      
      // 탭과 스크롤 위치 복원
      if (currentActiveTab) {
        const tabName = currentActiveTab.replace('TabBtn', '').replace('tab', '');
        if (tabName && document.getElementById(`${tabName}TabBtn`)) {
          switchTab(tabName);
        }
      }
      if (currentScrollTop > 0) {
        window.scrollTo(0, currentScrollTop);
      }
    } catch (err) {
      console.warn("폴링 중 오류:", err);
    }
  }, 30000); // 30초

  // ✅ 탭 포커스 시 즉시 확인
  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden) {
      console.log("👀 탭 포커스 - 방 상태 확인");
      try {
        await checkRoomStatusAndUpdate();
      } catch (err) {
        console.warn("탭 포커스 업데이트 오류:", err);
      }
    }
  });

  // 페이지 이탈 시 폴링 정리
  window.addEventListener('beforeunload', () => {
    if (pollInterval) clearInterval(pollInterval);
  });

  // 방 상태 확인 및 UI 업데이트
  async function checkRoomStatusAndUpdate() {
    try {
      const rooms = await callAPI("/rooms", "GET");
      const currentRoom = rooms.find(r => (r.id || r.roomId) === roomId);
      
      if (!currentRoom) return;

      const newMissionActive = currentRoom.missionActive === true || currentRoom.missionActive === "true";
      const newBingoActive = currentRoom.bingoActive === true || currentRoom.bingoActive === "true";
      const newLiarActive = currentRoom.liarActive === true || currentRoom.liarActive === "true";
      const newShopActive = currentRoom.shopActive === true || currentRoom.shopActive === "true";

      // 투표 메타 정보 확인
      let newVoteActive = false;
      let newVoteExpired = false;
      let newVoteExpiresAt = null;
      try {
        const voteMeta = await callAPI(`/vote/meta?roomId=${roomId}`, "GET");
        newVoteActive = voteMeta.voteActive === true;
        newVoteExpiresAt = voteMeta.expiresAt;
        
        if (newVoteActive && newVoteExpiresAt) {
          const now = new Date();
          const expires = new Date(newVoteExpiresAt);
          if (now > expires) {
            newVoteExpired = true;
          }
        }
      } catch (e) {
        console.warn("투표 메타 확인 실패", e);
      }

      // 투표 라운드 변경 감지 (expiresAt이 바뀌면 새 라운드)
      const voteRoundChanged = newVoteExpiresAt !== window.currentVoteExpiresAt;

      // 상태 변경 감지 및 페이지 새로고침
      const stateChanged = 
        newMissionActive !== window.currentMissionActive ||
        newBingoActive !== window.currentBingoActive ||
        newVoteActive !== window.currentVoteActive ||
        newLiarActive !== window.currentLiarActive ||
        newShopActive !== window.currentShopActive ||
        (newVoteExpired && !window.currentVoteExpired) ||
        voteRoundChanged; // 투표 라운드 변경 추가

      if (stateChanged) {
        console.log("🔄 방 상태 변경 감지 - UI 업데이트");
        
        // 상태 변경 시 필요한 UI만 업데이트 (페이지 새로고침 대신)
        if (newMissionActive !== window.currentMissionActive) {
          if (newMissionActive) {
            // 미션 탭 표시
            const missionTab = document.getElementById("missionTab");
            if (missionTab) missionTab.style.display = "block";
            loadMissions();
          } else {
            // 미션 탭 숨김
            const missionTab = document.getElementById("missionTab");
            if (missionTab) missionTab.style.display = "none";
          }
        }
        
        if (newShopActive !== window.currentShopActive) {
          if (newShopActive) {
            // 상점 탭 표시
            const shopTab = document.getElementById("shopTab");
            if (shopTab) shopTab.style.display = "block";
            loadShop();
          } else {
            // 상점 탭 숨김
            const shopTab = document.getElementById("shopTab");
            if (shopTab) shopTab.style.display = "none";
          }
        }
        
        if (newVoteActive !== window.currentVoteActive) {
          if (newVoteActive) {
            // 투표 섹션 표시
            const voteSection = document.getElementById("voteSection");
            if (voteSection) voteSection.style.display = "block";
            loadMyHeartCount();
          } else {
            // 투표 섹션 숨김
            const voteSection = document.getElementById("voteSection");
            if (voteSection) voteSection.style.display = "none";
          }
        }
        
        // 투표 제목 표시/숨김 업데이트
        const voteTitle = document.getElementById("voteTitle");
        if (voteTitle) {
          if (newVoteActive && !newVoteExpired) {
            voteTitle.style.display = "block";
          } else {
            voteTitle.style.display = "none";
          }
        }
        
        if (newLiarActive !== window.currentLiarActive) {
          if (newLiarActive && (!newVoteActive || newVoteExpired)) {
            loadLiarGame();
          }
        }
        
        // 상태 변수 업데이트
        window.currentMissionActive = newMissionActive;
        window.currentBingoActive = newBingoActive;
        window.currentVoteActive = newVoteActive;
        window.currentLiarActive = newLiarActive;
        window.currentShopActive = newShopActive;
        window.currentVoteExpired = newVoteExpired;
        window.currentVoteExpiresAt = newVoteExpiresAt;
        
        // 참여자 목록도 업데이트
        if (typeof window.loadParticipants === 'function') {
          window.loadParticipants();
        }
      } else {
        // 상태 변경이 없어도 주기적으로 모든 데이터 업데이트
        console.log("🔄 폴링: 데이터 업데이트 중...");
        
        // 1. 참여자 목록 항상 업데이트 (새 참여자 추가 감지 + 포인트 변화)
        if (typeof window.loadParticipants === 'function') {
          window.loadParticipants();
        }
        
        // 2. 투표 진행 중이면 사탕 수 업데이트
        if (window.currentVoteActive && !window.currentVoteExpired) {
          loadMyHeartCount();
        }
        
        // 3. 미션 목록 업데이트 (미션 활성화 시)
        if (newMissionActive) {
          loadMissions();
        }
        
        // 4. 상점 데이터 업데이트 (상점 활성화 시)
        if (newShopActive) {
          loadShop();
        }
      }
    } catch (err) {
      console.error("방 상태 확인 실패:", err);
    }
  }

  // 투표 카운트다운 함수
  function startVoteCountdown(expiresDate, element) {
    const updateCountdown = () => {
      const now = new Date();
      const diff = expiresDate - now;

      if (diff <= 0) {
        element.textContent = '🔒 투표 마감됨';
        element.style.color = '#ff6b6b';
        element.style.fontWeight = 'bold';
        
        // 마감 시 자동 새로고침
        console.log('⏰ 투표 마감! 3초 후 새로고침...');
        setTimeout(() => {
          location.reload();
        }, 3000);
        
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      let timeStr = '';
      if (hours > 0) {
        timeStr = `${hours}시간 ${minutes}분 ${seconds}초`;
      } else if (minutes > 0) {
        timeStr = `${minutes}분 ${seconds}초`;
      } else {
        timeStr = `${seconds}초`;
        element.style.color = '#ff6b6b'; // 1분 미만이면 빨간색
      }

      element.textContent = `⏰ 투표 마감까지: ${timeStr}`;
      element.style.fontWeight = 'bold';
      element.style.fontSize = '16px';
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    
    // 페이지 종료 시 인터벌 정리
    window.addEventListener('beforeunload', () => clearInterval(intervalId));
  }

  // 전화번호를 시드로 사용한 셔플 함수
  function shuffleWithSeed(array, seed) {
    const arr = [...array];
    
    // 전화번호 문자열을 해시값으로 변환
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      const char = seed.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & 0xffffffff; // 32bit 정수로 변환
    }
    hash = Math.abs(hash);
    
    // LCG (Linear Congruential Generator) 방식
    let state = hash;
    const lcg = () => {
      state = (state * 1103515245 + 12345) & 0x7fffffff;
      return state / 0x7fffffff;
    };
    
    // Fisher-Yates 셔플
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(lcg() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    
    return arr;
  }

  // 빙고 로딩 함수 (랜덤 미션 순서 방식)
  async function loadBingo() {
    try {
      // 전역 빙고 데이터 가져오기
      const bingoData = await callAPI("/bingo", "GET");
      const { title, description, grid } = bingoData;
      console.log("🎲 빙고 데이터:", bingoData);
      
      // 내 빙고 완료 상태 가져오기
      const myBingoData = await callAPI(`/bingo/my?roomId=${roomId}&phone=${phone}`, "GET");
      const completed = myBingoData.completed || [];
      console.log("✅ 완료된 칸:", completed);
      
      // 빙고판은 모두 동일하게 유지
      const fixedGrid = grid;
      
      // 미션과 위치 매핑 생성 (미션 -> 빙고 위치)
      const missionMap = [];
      for (let i = 0; i < fixedGrid.length; i++) {
        for (let j = 0; j < fixedGrid[i].length; j++) {
          missionMap.push({
            mission: fixedGrid[i][j],
            row: i,
            col: j,
            position: `${i}-${j}`
          });
        }
      }
      
      // 미션 순서만 전화번호 기반으로 셔플
      const shuffledMissions = shuffleWithSeed(missionMap, phone);
      console.log("🔀 셔플된 미션 순서:", shuffledMissions);
      
      const bingoGridEl = document.getElementById("bingoGrid");
      bingoGridEl.innerHTML = `
        <h3>${title || '빙고'}</h3>
        <p>${description || ''}</p>
        
        <!-- 빙고판 (모든 참여자 동일, 빈칸으로 표시) -->
        <div class="bingo-table">
          ${fixedGrid.map((row, i) => `
            <div class="bingo-row">
              ${row.map((cell, j) => {
                const position = `${i}-${j}`;
                const isCompleted = completed.includes(position);
                return `
                  <div class="bingo-cell ${isCompleted ? 'completed' : 'locked'}">
                    ${isCompleted ? '✅' : '🔒'}
                  </div>
                `;
              }).join('')}
            </div>
          `).join('')}
        </div>
        
        <!-- 미션 리스트 (참여자마다 순서 다름) -->
        <div class="bingo-mission-list">
          <h4>🎯 빙고 미션</h4>
          ${shuffledMissions.map((item, index) => {
            const { mission, row, col, position } = item;
            const isCompleted = completed.includes(position);
            
            // mission이 객체인 경우 처리
            let missionTitle, missionQuestion;
            if (typeof mission === 'object' && mission !== null) {
              missionTitle = mission.title || '';
              missionQuestion = mission.question || '';
            } else {
              missionTitle = mission || '';
              missionQuestion = '';
            }
            
            const escapedTitle = String(missionTitle).replace(/'/g, "\\'").replace(/"/g, '&quot;');
            const escapedQuestion = String(missionQuestion).replace(/'/g, "\\'").replace(/"/g, '&quot;');
            const displayText = missionQuestion ? `${missionTitle} - ${missionQuestion}` : missionTitle;
            
            return `
              <div class="bingo-mission-item ${isCompleted ? 'completed' : ''}"
                ${isCompleted ? '' : `onclick="completeBingoMission(${row}, ${col}, '${escapedTitle}', '${escapedQuestion}', ${mission.requirePhoto ? 'true' : 'false'})" style="cursor: pointer;"`}>
                <div class="mission-number">#${index + 1}</div>
                <div class="mission-text">${missionTitle}</div>
                <div class="check-mark">${isCompleted ? '✅' : '⭕'}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch (err) {
      console.error("빙고 불러오기 실패:", err);
      document.getElementById("bingoGrid").innerHTML = "<p>빙고를 불러올 수 없습니다.</p>";
    }
  }

  // S3 업로드 함수
  async function uploadToS3(file, type = "bingo") {
    const filename = `${Date.now()}_${file.name}`;
    const contentType = file.type || 'application/octet-stream';
    const query = `/upload-url?type=${type}&roomId=${roomId}&phone=${phone}&filename=${encodeURIComponent(filename)}&contentType=${encodeURIComponent(contentType)}`;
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
      throw new Error(`S3 업로드 실패: ${uploadResponse.status} ${uploadResponse.statusText}`);
    }
    
    return fileUrl;
  }

  // 모달 관련 전역 변수
  let currentBingoMission = null;

  // 빙고 미션 모달 열기
  window.completeBingoMission = (row, col, title, question, photoRequired = false) => {
    currentBingoMission = { row, col, title, question, photoRequired };
    
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalQuestion').textContent = question || '미션을 완료하셨나요?';
    document.getElementById('modalAnswer').value = '';
    
    // 사진 섹션 전체 표시/숨김
    const photoSection = document.getElementById('photoSection');
    const photoUploadBtn = document.getElementById('photoUploadBtn');
    
    if (photoRequired) {
      photoSection.style.setProperty('display', 'block', 'important');
      photoUploadBtn.style.setProperty('display', 'inline-block', 'important');
      document.getElementById('modalPhotoRequired').checked = true;
    } else {
      photoSection.style.setProperty('display', 'none', 'important');
    }
    
    document.getElementById('photoPreview').style.display = 'none';
    document.getElementById('modalPhoto').value = '';
    
    const modal = document.getElementById('bingoModal');
    modal.style.setProperty('display', 'flex', 'important');
  };

  // 모달 닫기
  window.closeBingoModal = () => {
    const modal = document.getElementById('bingoModal');
    modal.style.setProperty('display', 'none', 'important');
    currentBingoMission = null;
  };

  // 빙고 사진 선택 시 미리보기
  const photoInput = document.getElementById('modalPhoto');
  if (photoInput) {
    photoInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          document.getElementById('photoPreviewImg').src = event.target.result;
          document.getElementById('photoPreview').style.display = 'block';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // 미션 사진 선택 시 미리보기
  const missionPhotoInput = document.getElementById('missionModalPhoto');
  if (missionPhotoInput) {
    missionPhotoInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          document.getElementById('missionPhotoPreviewImg').src = event.target.result;
          document.getElementById('missionPhotoPreview').style.display = 'block';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // 빙고 답변 제출
  window.submitBingoAnswer = async () => {
    if (!currentBingoMission) return;

    const answer = document.getElementById('modalAnswer').value.trim();
    if (!answer) {
      showToast("답변을 입력해주세요", "error");
      return;
    }

    // 사진 필수 체크
    let photoUrl = null;
    if (currentBingoMission.photoRequired) {
      const file = document.getElementById('modalPhoto').files[0];
      if (!file) {
        showToast("사진을 첨부해주세요", "error");
        return;
      }
      try {
        console.log("📸 사진 업로드 중...");
        photoUrl = await uploadToS3(file, "bingo");
        console.log("✅ 사진 업로드 완료:", photoUrl);
      } catch (err) {
        console.error("사진 업로드 실패:", err);
        showToast("사진 업로드 실패", "error");
        return;
      }
    }

    const { row, col } = currentBingoMission;

    try {
      console.log("🎯 빙고 미션 제출:", { roomId, phone, row, col, answer, photoUrl });
      const result = await callAPI("/bingo/submit", "POST", { 
        roomId, 
        phone, 
        row,
        col,
        answer,
        photoUrl
      });
      console.log("✅ 빙고 제출 응답:", result);
      
      closeBingoModal();
      showToast("빙고 미션 완료! 칸이 열렸습니다 🎉", "success");
      loadBingo();
    } catch (err) {
      console.error("❌ 빙고 제출 실패:", err);
      showToast("빙고 제출 실패: " + err.message, "error");
    }
  };

  // 원형 안에 사탕 배치
  function renderHeartsInCircle(count) {
    const container = document.getElementById('floatingHearts');
    if (!container) return;
    
    container.innerHTML = '';
    
    // 사탕을 랜덤하게 원 안에 배치 (원래 하트 방식 그대로)
    for (let i = 0; i < count; i++) {
      const heart = document.createElement('div');
      heart.textContent = '🍭';
      
      // 원 안에 랜덤 위치 (원형 내부만, 가장자리에서 여유 두기)
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 35; // 원의 중심에서 최대 35% 거리
      const x = 50 + Math.cos(angle) * radius;
      const y = 50 + Math.sin(angle) * radius;
      
      heart.style.cssText = `
        position: absolute;
        left: ${x}%;
        top: ${y}%;
        transform: translate(-50%, -50%);
        font-size: ${18 + Math.random() * 16}px;
        opacity: 0.85;
        animation: float ${2 + Math.random() * 2}s ease-in-out infinite;
        animation-delay: ${Math.random() * 2}s;
      `;
      
      container.appendChild(heart);
    }
  }

  // 내가 받은 사탕 수 조회
  async function loadMyHeartCount() {
    try {
      const res = await callAPI(`/vote/result?roomId=${roomId}&phone=${phone}`, "GET");
      const heartCount = res.heartCount || 0;
      const myHeartCountEl = document.getElementById('myHeartCount');
      if (myHeartCountEl) {
        myHeartCountEl.textContent = heartCount;
      }
      
      // 원형 안에 사탕 렌더링
      renderHeartsInCircle(heartCount);
    } catch (err) {
      console.error("사탕 수 조회 실패:", err);
    }
  }

  // 투표하기
  async function castVote(toCode) {
    // 해당 코드의 닉네임 찾기
    const nickname = await getNicknameByCode(toCode);
    const displayName = nickname || `#${toCode}`;
    
    // 예쁜 확인 모달 표시
    const confirmed = await showVoteConfirmModal(displayName);
    if (!confirmed) return;
    
    try {
      await callAPI("/votes/cast", "POST", { roomId, fromPhone: phone, toCode });
      showToast("투표 완료! 🍭", "success");
      loadParticipants();
      loadMyHeartCount();
    } catch (err) {
      console.error("투표 실패:", err);
      showToast(err.message || "투표 실패", "error");
    }
  }

  // 코드로 닉네임 찾기
  async function getNicknameByCode(code) {
    try {
      const data = await callAPI(`/participants?roomId=${roomId}`, "GET");
      const participants = data?.participants || data || [];
      const participant = participants.find(p => {
        const pCode = p.code?.S || p.code;
        return pCode === code;
      });
      return participant ? (participant.nickname?.S || participant.nickname) : null;
    } catch (err) {
      console.warn("닉네임 조회 실패:", err);
      return null;
    }
  }

  // 투표 확인 모달 표시
  function showVoteConfirmModal(displayName) {
    return new Promise((resolve) => {
      // 모달 오버레이 생성
      const overlay = document.createElement('div');
      overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        padding: 20px;
        box-sizing: border-box;
      `;

      // 모달 컨테이너
      const modal = document.createElement('div');
      modal.style.cssText = `
        background: white;
        border-radius: 16px;
        padding: 30px;
        max-width: 400px;
        width: 100%;
        text-align: center;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        animation: modalSlideUp 0.3s ease;
      `;

      modal.innerHTML = `
        <div style="font-size: 48px; margin-bottom: 20px;">🍭</div>
        <h3 style="margin: 0 0 16px 0; color: #2d3748; font-size: 20px; font-weight: 600;">
          '${displayName}'님에게 투표하시겠습니까?
        </h3>
        <p style="margin: 0 0 24px 0; color: #666; font-size: 14px;">
          투표는 한 번만 가능하며, 변경할 수 없습니다.
        </p>
        <div style="display: flex; gap: 12px; justify-content: center;">
          <button id="voteCancel" style="
            padding: 12px 24px;
            border: 2px solid #e2e8f0;
            background: white;
            color: #4a5568;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
          ">취소</button>
          <button id="voteConfirm" style="
            padding: 12px 24px;
            border: none;
            background: linear-gradient(135deg, #ff6b00 0%, #ff8c00 100%);
            color: white;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
            box-shadow: 0 4px 12px rgba(255, 107, 0, 0.4);
          ">투표하기</button>
        </div>
      `;

      // 버튼 이벤트
      const cancelBtn = modal.querySelector('#voteCancel');
      const confirmBtn = modal.querySelector('#voteConfirm');

      cancelBtn.addEventListener('click', () => {
        document.body.removeChild(overlay);
        resolve(false);
      });

      confirmBtn.addEventListener('click', () => {
        document.body.removeChild(overlay);
        resolve(true);
      });

      // 오버레이 클릭 시 취소
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          document.body.removeChild(overlay);
          resolve(false);
        }
      });

      // 호버 효과
      cancelBtn.addEventListener('mouseenter', () => {
        cancelBtn.style.background = '#f7fafc';
        cancelBtn.style.borderColor = '#cbd5e0';
      });

      confirmBtn.addEventListener('mouseenter', () => {
        confirmBtn.style.transform = 'translateY(-2px)';
        confirmBtn.style.boxShadow = '0 6px 16px rgba(255, 107, 0, 0.6)';
      });

      overlay.appendChild(modal);
      document.body.appendChild(overlay);
    });
  }

  // 라이어 게임 로드
  async function loadLiarGame() {
    const liarSection = document.getElementById('liarSection');
    const liarGuessArea = document.getElementById('liarGuessArea');
    
    if (!liarSection || !liarGuessArea) return;

    // 코드 입력 UI
    liarGuessArea.innerHTML = `
      <div style="max-width: 400px; margin: 0 auto;">
        <div style="margin-bottom: 20px;">
          <label style="display: block; color: white; font-size: 16px; margin-bottom: 8px; text-align: center;">
            상대방의 4자리 코드를 입력하세요
          </label>
          <input type="text" 
                 id="liarCodeInput" 
                 maxlength="4" 
                 placeholder="예: 1234"
                 style="width: 100%; padding: 16px; font-size: 24px; text-align: center; border: 3px solid #ffeaa7; border-radius: 12px; background: rgba(255,255,255,0.95); color: #2d3436; font-weight: bold; letter-spacing: 8px;"
                 onkeypress="if(event.key === 'Enter') submitLiarGuessFromInput()"
                 oninput="this.value = this.value.replace(/[^0-9]/g, '')">
        </div>
        <button id="submitLiarGuess" class="btn-liar-submit" 
                onclick="submitLiarGuessFromInput()"
                style="width: 100%; padding: 16px; background: linear-gradient(135deg, #ffeaa7 0%, #fdcb6e 100%); border: none; border-radius: 12px; font-size: 18px; font-weight: bold; color: #2d3436; cursor: pointer; transition: all 0.3s;"
                onmouseover="this.style.transform='scale(1.02)'"
                onmouseout="this.style.transform='scale(1)'">
          🎯 제출하기
        </button>
      </div>
    `;

    liarSection.style.display = 'block';
  }

  // 라이어 게임 제출 (코드 입력 방식)
  window.submitLiarGuessFromInput = async function() {
    const codeInput = document.getElementById('liarCodeInput');
    if (!codeInput) return;

    const guessedCode = codeInput.value.trim();
    
    if (!guessedCode || guessedCode.length !== 4) {
      showToast("4자리 코드를 입력해주세요", "error");
      codeInput.focus();
      return;
    }

    // 본인 코드 차단
    if (guessedCode === window.currentUserCode) {
      showToast("❌ 본인 코드는 입력할 수 없습니다", "error");
      codeInput.value = "";
      codeInput.focus();
      return;
    }

    if (!confirm(`코드 #${guessedCode}가 나에게 투표했다고 제출하시겠습니까?`)) return;
    
    try {
      const payload = {
        roomId,
        guesserPhone: phone,
        guessedCode
      };
      
      console.log("🎯 라이어 게임 제출 payload:", payload);
      console.log("roomId:", roomId, "type:", typeof roomId);
      console.log("guesserPhone:", phone, "type:", typeof phone);
      console.log("guessedCode:", guessedCode, "type:", typeof guessedCode);
      
      const res = await callAPI("/liar/submit", "POST", payload);
      
      console.log("✅ 라이어 게임 제출 결과:", res);
      console.log("correct:", res.correct, "type:", typeof res.correct);
      console.log("guesserPoints:", res.guesserPoints, "type:", typeof res.guesserPoints);
      console.log("guessedPoints:", res.guessedPoints, "type:", typeof res.guessedPoints);
      
      const isCorrect = res.correct === true;
      const myPoints = res.guesserPoints || 0;
      const targetPoints = res.guessedPoints || 0;
      
      if (isCorrect) {
        showToast(`🎉 정답! #${guessedCode}가 당신을 좋아했어요! (+${myPoints}점)`, "success");
      } else {
        showToast(`😢 틀렸어요... #${guessedCode}에게 +${targetPoints}점`, "error");
      }
      
      // 라이어 섹션 숨기기
      const liarSection = document.getElementById('liarSection');
      if (liarSection) {
        liarSection.innerHTML = `
          <div style="text-align: center; margin-bottom: 16px;">
            <img src="images/liar.png" alt="라이어 게임" style="width: 80px; height: 80px; margin-bottom: 8px;">
            <h3 style="color: white; margin: 0;">라이어 게임 완료</h3>
          </div>
          <p style="color: rgba(255,255,255,0.9); text-align: center; font-size: 16px;">
            ${isCorrect ? '🎉 정답입니다!' : '😢 틀렸습니다...'}<br>
            <strong style="color: #ffeaa7; font-size: 20px;">+${myPoints}점 획득</strong>
          </p>
        `;
      }
      
      // 참여자 목록 새로고침 (포인트 업데이트)
      setTimeout(() => {
        loadParticipants();
      }, 1000);
      
    } catch (err) {
      console.error("라이어 게임 제출 실패:", err);
      showToast("제출 실패: " + (err.message || "알 수 없는 오류"), "error");
    }
  };

  window.loadParticipants = async function() {
    try {
      const data = await callAPI(`/participants?roomId=${roomId}`, "GET");
      const list = data?.participants || data || [];
      const div = document.getElementById("participantList");
      div.innerHTML = "";
      document.getElementById("participantCount").textContent = list.length;

      if (!Array.isArray(list) || list.length === 0) {
        div.innerHTML = "<p>참여자가 없습니다.</p>";
        return;
      }

      // 내 성별 찾기
      let myGender = null;
      const me = list.find(p => {
        const code = p.code?.S || p.code;
        return code === window.currentUserCode;
      });
      if (me) {
        myGender = me.gender?.S || me.gender;
      }

      // 내가 투표한 대상 확인
      let myVotedCode = null;
      try {
        const myVoteRes = await callAPI(`/votes/my?roomId=${roomId}&fromPhone=${phone}`, "GET");
        if (myVoteRes.voted) {
          myVotedCode = myVoteRes.toCode;
        }
      } catch (err) {
        console.warn("내 투표 확인 실패:", err);
      }

      list.forEach((p) => {
        const name = p.nickname?.S || p.nickname || "이름없음";
        const code = p.code?.S || p.code || "----";
        const pt = p.points?.N || p.points || "0";
        const gender = p.gender?.S || p.gender || "-";
        const genderIcon = gender === "M" ? "👨" : gender === "F" ? "👩" : "👤";
        const genderText = gender === "M" ? "남자" : gender === "F" ? "여자" : "";
        const profileImageUrl = p.profileImageUrl?.S || p.profileImageUrl || null;
        const isMe = (code === window.currentUserCode);

        const genderClass = gender === "M" ? "participant-male" : gender === "F" ? "participant-female" : "";
        const el = document.createElement("div");
        el.className = `card-item ${genderClass}`;
        el.style.cssText = "display: flex; align-items: center; justify-content: space-between; gap: 12px;";
        
        // 본인인 경우 미션 탭에 점수 표시
        if (isMe) {
          console.log("👤 본인 포인트 업데이트:", pt, "타입:", typeof pt);
          console.log("원본 데이터:", p.points);
          const myPointsEl = document.getElementById('myPoints');
          if (myPointsEl) {
            myPointsEl.textContent = pt + '점';
            console.log("✅ myPoints 업데이트 완료:", myPointsEl.textContent);
          }
        }
        
        const pointsDisplay = isMe ? `<strong style="color: #FFD700; font-size: 1.3em; font-weight: bold; text-shadow: 0 0 10px #FFD700;">${pt}점</strong>` : "";

        // 투표 버튼 (투표 활성화 시에만, 본인 제외, 동성 제외, 투표 완료 시 모든 버튼 숨김)
        let voteButton = '';
        if (window.currentVoteActive && !window.currentVoteExpired && !isMe && myGender && gender !== myGender) {
          // 이미 투표를 완료했으면 모든 버튼 숨김
          if (myVotedCode) {
            // 투표 완료 - 버튼 없음
            voteButton = '';
          } else {
            // 아직 투표 안 함 - 투표 버튼 표시
            voteButton = `<button class="btn-vote" onclick="castVote('${code}')" style="background: linear-gradient(135deg, #ff8c00 0%, #ff6b00 100%); color: white; padding: 8px 16px; border: none; border-radius: 20px; cursor: pointer; font-size: 14px; font-weight: 600; transition: transform 0.2s;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">🎃 투표</button>`;
          }
        }
        // 투표 마감 시 모든 버튼 숨김

        el.innerHTML = `
          <div class="participant-row" style="display: flex; align-items: center; gap: 12px; flex: 1;">
            ${profileImageUrl ? `<img src="${encodeURI(profileImageUrl)}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; box-shadow: 0 2px 4px rgba(0,0,0,0.2);" alt="프로필">` : `<div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%); display: flex; align-items: center; justify-content: center; font-size: 20px; color: white; font-weight: bold;">${name.charAt(0)}</div>`}
            <div class="participant-info">
              ${name} (#${code}) · ${genderText}${pointsDisplay ? ` · ${pointsDisplay}` : ""}
            </div>
          </div>
          ${voteButton}
        `;

        div.appendChild(el);
      });
    } catch (err) {
      console.error("참여자 불러오기 실패:", err);
    }
  };

  // castVote 함수를 전역으로 노출
  window.castVote = castVote;

  async function loadMissions() {
    try {
      // 캐시 방지를 위한 타임스탬프 추가
      const timestamp = Date.now();
      const data = await callAPI(`/missions/my?roomId=${roomId}&phone=${phone}&t=${timestamp}`, "GET");
      console.log("🎯 미션 데이터:", data);
      
      // data가 배열인지 확인하고, 아니면 배열로 변환
      const missions = Array.isArray(data) ? data : (data?.missions || []);
      console.log("🎯 파싱된 미션:", missions);
      
      const missionList = document.getElementById("missionList");
      missionList.innerHTML = "";
      
      if (!Array.isArray(missions) || missions.length === 0) {
        missionList.innerHTML = "<p>등록된 미션이 없습니다.</p>";
        document.getElementById("missionCount").textContent = "0";
        return;
      }

      document.getElementById("missionCount").textContent = missions.length;

      let completedCount = 0;
      missions.forEach((m, index) => {
        const isDone = m.done === true || m.completed === true || m.status === 'completed';
        if (isDone) completedCount++;

        const missionDiv = document.createElement("div");
        missionDiv.className = `bingo-mission-item ${isDone ? 'completed' : ''}`;
        
        missionDiv.innerHTML = `
          <div class="mission-number">#${index + 1}</div>
          <div class="mission-text">
            <div style="font-weight: bold;">${m.title}</div>
            <div style="font-size: 13px; color: #FFD700; margin-top: 4px;">${m.points >= 0 ? '+' : ''}${m.points}점</div>
          </div>
          <div class="check-mark">${isDone ? '✅' : '⭕'}</div>
        `;
        
        // 미완료 미션은 클릭 가능하도록
        if (!isDone) {
          missionDiv.style.cursor = 'pointer';
          missionDiv.onclick = () => openMissionModal(m);
        }
        missionList.appendChild(missionDiv);
      });

      updateMissionProgress(completedCount, missions.length);
    } catch (err) {
      console.error("미션 불러오기 실패:", err);
      document.getElementById("missionList").innerHTML = "<p>미션을 불러올 수 없습니다.</p>";
    }
  }

  function updateMissionProgress(completed, total) {
    const progressText = document.getElementById("missionProgressText");
    const progressFill = document.getElementById("missionProgressFill");
    
    if (progressText) {
      progressText.textContent = `${completed} / ${total} 완료`;
    }
    
    if (progressFill) {
      const percentage = total > 0 ? (completed / total) * 100 : 0;
      progressFill.style.width = `${percentage}%`;
    }
  }

  // 미션 모달 관련 전역 변수
  let currentMission = null;

  // 미션 모달 열기
  window.openMissionModal = (mission) => {
    currentMission = mission;
    
    document.getElementById('missionModalTitle').textContent = mission.title;
    document.getElementById('missionModalDescription').textContent = mission.description || '상대방 코드를 입력하세요';
    
    // 4칸 코드 입력 초기화 및 이벤트 리스너 연결
    for (let i = 1; i <= 4; i++) {
      const input = document.getElementById(`codeDigit${i}`);
      if (!input) continue;
      
      input.value = '';
      
      // 기존 이벤트 리스너 제거 (중복 방지)
      input.replaceWith(input.cloneNode(true));
      const newInput = document.getElementById(`codeDigit${i}`);
      
      // input 이벤트: 자동으로 다음 칸 이동
      newInput.addEventListener('input', (e) => {
        const value = e.target.value;
        
        // 숫자만 허용
        e.target.value = value.replace(/[^0-9]/g, '');
        
        // 입력되면 다음 칸으로 이동
        if (e.target.value && i < 4) {
          document.getElementById(`codeDigit${i + 1}`)?.focus();
        }
      });
      
      // keydown 이벤트: 백스페이스로 이전 칸 이동
      newInput.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !e.target.value && i > 1) {
          document.getElementById(`codeDigit${i - 1}`)?.focus();
        }
      });
    }
    
    // 첫 번째 칸에 포커스
    const firstDigit = document.getElementById('codeDigit1');
    if (firstDigit) {
      setTimeout(() => firstDigit.focus(), 100);
    }
    
    // 텍스트 답변 섹션 표시/숨김
    const textAnswerGroup = document.getElementById('textAnswerGroup');
    if (mission.textAnswerRequired) {
      if (textAnswerGroup) textAnswerGroup.style.display = 'block';
    } else {
      if (textAnswerGroup) textAnswerGroup.style.display = 'none';
    }
    
    // 사진 첨부 섹션 표시/숨김
    const photoInput = document.getElementById('missionModalPhoto');
    const photoPreview = document.getElementById('missionPhotoPreview');
    
    if (mission.photoRequired) {
      if (photoInput) photoInput.parentElement.style.display = 'block';
    } else {
      if (photoInput) photoInput.parentElement.style.display = 'none';
    }
    
    // 초기화
    if (photoInput) photoInput.value = '';
    if (photoPreview) photoPreview.style.display = 'none';
    document.getElementById('missionModalTextAnswer').value = '';
    
    const modal = document.getElementById('missionModal');
    modal.style.setProperty('display', 'flex', 'important');
  };

  // 미션 모달 닫기
  window.closeMissionModal = () => {
    const modal = document.getElementById('missionModal');
    modal.style.setProperty('display', 'none', 'important');
    document.getElementById('missionPhotoPreview').style.display = 'none';
    document.getElementById('missionModalPhoto').value = '';
    currentMission = null;
  };

  // 미션 답변 제출
  window.submitMissionAnswer = async () => {
    if (!currentMission) return;

    // 4칸 코드 입력 값 조합
    const digit1 = document.getElementById('codeDigit1')?.value || '';
    const digit2 = document.getElementById('codeDigit2')?.value || '';
    const digit3 = document.getElementById('codeDigit3')?.value || '';
    const digit4 = document.getElementById('codeDigit4')?.value || '';
    const codeInput = (digit1 + digit2 + digit3 + digit4).trim();
    
    if (!codeInput || codeInput.length !== 4) {
      showToast("4자리 코드를 모두 입력해주세요", "error");
      return;
    }

    // 본인 코드 입력 차단
    if (codeInput === window.currentUserCode) {
      showToast("❌ 본인 코드는 입력할 수 없습니다", "error");
      return;
    }

    let imageUrl = null;
    const file = document.getElementById('missionModalPhoto').files[0];

    // 텍스트 답변 필수 체크
    const textAnswer = document.getElementById('missionModalTextAnswer').value.trim();
    if (currentMission.textAnswerRequired && !textAnswer) {
      showToast("📝 답변을 입력해주세요", "error");
      return;
    }

    // 사진 첨부 필수 체크
    if (currentMission.photoRequired && !file) {
      showToast("📸 사진을 첨부해주세요", "error");
      return;
    }

    if (file) {
      try {
        console.log("📸 미션 사진 업로드 중...");
        imageUrl = await uploadToS3(file, "mission");
        console.log("✅ 미션 사진 업로드 완료:", imageUrl);
      } catch (err) {
        console.error("사진 업로드 실패:", err);
        showToast("사진 업로드 실패", "error");
        return;
      }
    }

    try {
      // missionId 앞에 mission- prefix 추가
      const missionIdWithPrefix = currentMission.id.startsWith('mission-') 
        ? currentMission.id 
        : `mission-${currentMission.id}`;
      
      const payload = {
        roomId,
        missionId: missionIdWithPrefix,
        phone,
        targetCode: codeInput,
        imageUrl, // ✅ 사진 URL 함께 전송
        textAnswer: textAnswer || null // ✅ 텍스트 답변 함께 전송
      };
      
      console.log("🎯 미션 제출:", payload);
      const res = await callAPI("/missions/submit", "POST", payload);
      console.log("✅ 미션 제출 응답:", res);
      console.log("응답 포인트:", res.points, "타입:", typeof res.points);
      
      // 즉시 포인트 업데이트 (모든 탭에 반영)
      const myPointsEl = document.getElementById('myPoints');
      const shopMyPointsEl = document.getElementById('shopMyPoints');
      
      if (res.points !== undefined) {
        const currentPoints = parseInt(myPointsEl?.textContent) || 0;
        const newPoints = currentPoints + (res.points || 0);
        
        // 미션 탭 포인트 업데이트
        if (myPointsEl) {
          myPointsEl.textContent = newPoints + '점';
        }
        
        // 상점 탭 포인트 업데이트
        if (shopMyPointsEl) {
          shopMyPointsEl.textContent = newPoints + '점';
        }
        
        console.log("포인트 즉시 업데이트:", currentPoints, "→", newPoints);
      }
      
      closeMissionModal();
      showToast("미션 완료! " + (res.points >= 0 ? "+" : "") + res.points + "점", "success");
      
      // 참여자 목록 새로고침하여 실제 포인트 확인
      setTimeout(() => {
        window.loadParticipants();
      }, 1000);
      
      loadMissions();
    } catch (err) {
      console.error("❌ 미션 제출 실패:", err);
      showToast(err.message || "제출 실패", "error");
    }
  };

  // 모든 함수 정의 후 초기 데이터 로드
  if (typeof window.loadParticipants === 'function') {
    window.loadParticipants();
  }
});

function switchTab(name) {
  document.querySelectorAll(".tab-btn").forEach((btn) => btn.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach((sec) => sec.classList.add("hidden"));

  document.getElementById(`${name}TabBtn`).classList.add("active");
  document.getElementById(`tab-${name}`).classList.remove("hidden");
}

// 상점 로드
async function loadShop() {
  try {
    const params = new URLSearchParams(location.search);
    const roomId = params.get("roomId");
    const phone = params.get("phone");

    const items = await callAPI("/shop/items", "GET");
    const shopList = document.getElementById("shopItemList");
    shopList.innerHTML = "";

    if (!Array.isArray(items) || items.length === 0) {
      shopList.innerHTML = "<p>등록된 아이템이 없습니다.</p>";
      return;
    }

    // 포인트 순으로 정렬 (낮은 포인트가 먼저)
    items.sort((a, b) => (a.price || 0) - (b.price || 0));

    items.forEach(item => {
      const card = document.createElement("div");
      card.className = "card-item";
      card.innerHTML = `
        <strong>${item.title}</strong><br/>
        <span style="color: #666; font-size: 13px;">${item.description || ""}</span><br/>
        <span style="color: #667eea; font-weight: bold; font-size: 16px; margin-top: 8px; display: inline-block;">${item.price}P</span><br/>
        <button class="btn btn-primary" style="margin-top: 8px;" onclick="purchaseItem('${item.itemId}', ${item.price}, '${item.title}')">구매하기</button>
      `;
      shopList.appendChild(card);
    });

    // 내 포인트 업데이트
    const participantsRes = await callAPI(`/participants?roomId=${roomId}`, "GET");
    const participants = participantsRes?.participants || participantsRes || [];
    const me = participants.find(p => {
      const pPhone = p.phone?.S || p.phone;
      return pPhone === phone;
    });
    const myPoints = me?.points?.N || me?.points || 0;
    const shopPointsEl = document.getElementById('shopMyPoints');
    if (shopPointsEl) {
      shopPointsEl.textContent = myPoints + '점';
    }

    loadMyItems();
  } catch (err) {
    console.error("상점 불러오기 실패:", err);
    document.getElementById("shopItemList").innerHTML = "<p>상점을 불러올 수 없습니다.</p>";
  }
}

async function loadMyItems() {
  try {
    const params = new URLSearchParams(location.search);
    const roomId = params.get("roomId");
    const phone = params.get("phone");

    const myItems = await callAPI(`/shop/my-items?roomId=${roomId}&phone=${phone}`, "GET");
    const myList = document.getElementById("myItemList");
    myList.innerHTML = "";

    if (!Array.isArray(myItems) || myItems.length === 0) {
      myList.innerHTML = "<p>아직 구매한 아이템이 없습니다.</p>";
      return;
    }

    // 포인트 순으로 정렬 (낮은 포인트가 먼저)
    myItems.sort((a, b) => (a.price || 0) - (b.price || 0));

    myItems.forEach(item => {
      const card = document.createElement("div");
      card.className = "card-item";
      card.innerHTML = `
        <strong>${item.title}</strong> x${item.quantity}<br/>
        <span style="color: #666; font-size: 13px;">${item.description || ""}</span><br/>
        <button class="btn btn-primary" style="margin-top: 8px; background: #48bb78;" onclick="useItem('${item.itemId}', '${item.purchaseIds[0]}', '${item.title}')">사용하기</button>
      `;
      myList.appendChild(card);
    });
  } catch (err) {
    console.error("내 아이템 불러오기 실패:", err);
    document.getElementById("myItemList").innerHTML = "<p>아이템을 불러올 수 없습니다.</p>";
  }
}

async function purchaseItem(itemId, price, itemTitle) {
  const params = new URLSearchParams(location.search);
  const roomId = params.get("roomId");
  const phone = params.get("phone");

  const modal = document.createElement('div');
  modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 9999;';
  
  const box = document.createElement('div');
  box.style.cssText = 'background: white; padding: 24px; border-radius: 16px; max-width: 320px; text-align: center; box-shadow: 0 8px 32px rgba(0,0,0,0.3);';
  box.innerHTML = `
    <div style="font-size: 48px; margin-bottom: 16px;">🛒</div>
    <h3 style="margin-bottom: 12px; color: #2d3748;">구매 확인</h3>
    <p style="color: #4a5568; margin-bottom: 20px;">${price}포인트를 사용하여<br/><strong>${itemTitle || '이 아이템'}</strong>을 구매하시겠습니까?</p>
    <div style="display: flex; gap: 8px;">
      <button id="confirmBtn" style="flex: 1; padding: 12px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">구매</button>
      <button id="cancelBtn" style="flex: 1; padding: 12px; background: #e2e8f0; color: #4a5568; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">취소</button>
    </div>
  `;
  
  modal.appendChild(box);
  document.body.appendChild(modal);
  
  box.querySelector('#confirmBtn').onclick = async () => {
    document.body.removeChild(modal);
    
    try {
      await callAPI("/shop/purchase", "POST", {
        roomId,
        phone,
        itemId,
        price,
        itemTitle
      });
      
      showToast(`${itemTitle} 구매 완료!`, "success");
      
      // 상점 새로고침
      loadShop();
      loadMyItems();
      
      // 참여자 목록도 새로고침 (포인트 반영)
      if (typeof window.loadParticipants === 'function') {
        window.loadParticipants();
      }
    } catch (err) {
      showToast("구매 실패: " + err.message, "error");
    }
  };
  
  box.querySelector('#cancelBtn').onclick = () => {
    document.body.removeChild(modal);
  };
  
  modal.onclick = (e) => {
    if (e.target === modal) {
      document.body.removeChild(modal);
    }
  };
}

async function useItem(itemId, purchaseId, itemTitle) {
  const params = new URLSearchParams(location.search);
  const roomId = params.get("roomId");
  const phone = params.get("phone");
  
  // 커스텀 모달 생성
  const modal = document.createElement('div');
  modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 9999;';
  
  const box = document.createElement('div');
  box.style.cssText = 'background: white; padding: 24px; border-radius: 16px; max-width: 320px; text-align: center; box-shadow: 0 8px 32px rgba(0,0,0,0.3);';
  box.innerHTML = `
    <div style="font-size: 48px; margin-bottom: 16px;">✨</div>
    <h3 style="margin-bottom: 12px; color: #2d3748;">아이템 사용</h3>
    <p style="color: #4a5568; margin-bottom: 20px;"><strong>${itemTitle}</strong>을(를) 사용하시겠습니까?<br/><span style="font-size: 13px; color: #718096;">사용하면 관리자에게 주문이 전송됩니다.</span></p>
    <div style="display: flex; gap: 8px;">
      <button id="useConfirmBtn" style="flex: 1; padding: 12px; background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">사용</button>
      <button id="useCancelBtn" style="flex: 1; padding: 12px; background: #e2e8f0; color: #4a5568; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">취소</button>
    </div>
  `;
  
  modal.appendChild(box);
  document.body.appendChild(modal);
  
  box.querySelector('#useConfirmBtn').onclick = async () => {
    document.body.removeChild(modal);
    
    try {
      await callAPI("/shop/use", "POST", {
        roomId,
        phone,
        purchaseId,
        itemId,
        itemTitle
      });
      
      showToast(`${itemTitle} 사용 완료! 관리자에게 주문이 전송되었습니다.`, "success");
      loadMyItems();
    } catch (err) {
      showToast("사용 실패: " + err.message, "error");
    }
  };
  
  box.querySelector('#useCancelBtn').onclick = () => {
    document.body.removeChild(modal);
  };
  
  modal.onclick = (e) => {
    if (e.target === modal) {
      document.body.removeChild(modal);
    }
  };
}
