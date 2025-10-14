// js/admin.js

async function createRoom() {
    const roomName = document.getElementById("roomName").value;
    const result = document.getElementById("result");
  
    if (!roomName) {
      result.textContent = "방 제목을 입력하세요.";
      return;
    }
  
    try {
      const res = await callAPI("/rooms", "POST", { title: roomName });
      result.textContent = `방 생성 성공: ${JSON.stringify(res)}`;
      fetchRooms(); // 생성 후 리스트 갱신
    } catch (err) {
      result.textContent = `오류 발생: ${err.message}`;
    }
  }
  
  async function upsertMission() {
    const result = document.getElementById("missionResult");
    const roomId = document.getElementById("missionRoomId").value.trim();
    const missionId = document.getElementById("missionId").value.trim();
    const title = document.getElementById("missionTitle").value.trim();
    const description = document.getElementById("missionDesc").value.trim();
    const points = parseInt(document.getElementById("missionPoints").value.trim(), 10);
  
    if (!roomId || !missionId || !title || isNaN(points)) {
      result.textContent = "모든 필드를 정확히 입력해주세요.";
      return;
    }
  
    try {
      const payload = { roomId, missionId, title, description, points };
      const res = await callAPI("/admin/missions", "POST", payload);
      result.textContent = `미션 저장 성공: ${JSON.stringify(res)}`;
    } catch (err) {
      result.textContent = `미션 저장 오류: ${err.message}`;
    }
  }
  
  async function setMissionActive(isActive) {
    const result = document.getElementById("missionResult");
    const roomId = document.getElementById("missionToggleRoomId").value.trim();
  
    if (!roomId) {
      result.textContent = "roomId를 입력하세요.";
      return;
    }
  
    try {
      const payload = { roomId, active: isActive };
      const res = await callAPI("/admin/missions/active", "POST", payload);
      result.textContent = `미션 ${isActive ? "활성화" : "비활성화"} 성공: ${JSON.stringify(res)}`;
    } catch (err) {
      result.textContent = `상태 변경 오류: ${err.message}`;
    }
  }
  
  // 기존 fetchRooms 함수는 fetchRoomsInternal을 호출하도록 변경
  async function fetchRooms() {
    await fetchRoomsInternal();
  }

  // 방 미션 상태를 부드럽게 업데이트하는 함수
  async function updateRoomMissionStatus(roomId, isActive) {
    // 모든 방 카드를 순회하며 해당 roomId를 찾기
    const roomCards = document.querySelectorAll('.room-card');
    let targetCard = null;

    for (const card of roomCards) {
      // 여러 방법으로 roomId 찾기
      if (card.dataset.roomId === roomId ||
          card.querySelector(`[id="count-${roomId}"]`) ||
          card.textContent.includes(roomId)) {
        targetCard = card;
        break;
      }
    }

    if (targetCard) {
      const toggleBtn = targetCard.querySelector('.btn-mission');

      // 버튼 상태는 이미 toggleMissionFromButton에서 업데이트되었으므로 애니메이션만
      if (toggleBtn && toggleBtn.dataset.currentState !== String(isActive)) {
        toggleBtn.style.transform = 'scale(0.95)';
        setTimeout(() => {
          toggleBtn.style.transform = 'scale(1)';
        }, 150);
      }

      // 미션 상태 텍스트 업데이트
      const statusElement = targetCard.querySelector('.mission-active, .mission-inactive');
      if (statusElement) {
        statusElement.textContent = isActive ? '🎯 미션 활성' : '⚪ 미션 비활성';
        statusElement.className = `value ${isActive ? 'mission-active' : 'mission-inactive'}`;
      }
    } else {
      console.warn(`Room card not found for roomId: ${roomId}`);
    }
  }

  // 토스트 알림 함수
  function showToast(message, type = 'info') {
    // 기존 토스트 제거
    const existingToast = document.querySelector('.toast');
    if (existingToast) {
      existingToast.remove();
    }

    // 토스트 생성
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    // 스타일 적용
    Object.assign(toast.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      padding: '12px 20px',
      borderRadius: '8px',
      color: 'white',
      fontWeight: 'bold',
      fontSize: '14px',
      zIndex: '1000',
      transform: 'translateX(100%)',
      transition: 'transform 0.3s ease',
      maxWidth: '300px',
      wordWrap: 'break-word'
    });

    // 타입별 색상
    const colors = {
      success: '#4CAF50',
      error: '#f44336',
      info: '#2196F3'
    };
    toast.style.backgroundColor = colors[type] || colors.info;

    document.body.appendChild(toast);

    // 애니메이션
    setTimeout(() => {
      toast.style.transform = 'translateX(0)';
    }, 100);

    // 자동 제거
    setTimeout(() => {
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, 3000);
  }

  // 뒤로가기 부드러운 전환 함수
  function goBackWithTransition() {
    // 페이드 아웃 효과
    document.body.style.transition = 'opacity 0.3s ease';
    document.body.style.opacity = '0';

    setTimeout(() => {
      location.href = 'index.html';
    }, 300);
  }

  // 버튼에서 미션 토글 (현재 상태를 버튼 data에서 읽어옴)
  function toggleMissionFromButton(element) {
    const roomId = element.dataset.roomId;
    const currentState = element.dataset.currentState === 'true';
    const newState = !currentState;

    // 토글 스위치 상태 업데이트
    element.dataset.currentState = newState;
    element.classList.toggle('active', newState);
    
    // 상태 텍스트 업데이트 (토글 스위치 옆의 ON/OFF)
    const statusSpan = element.nextElementSibling;
    if (statusSpan && statusSpan.classList.contains('toggle-status')) {
      statusSpan.textContent = newState ? 'ON' : 'OFF';
      statusSpan.classList.toggle('active', newState);
      statusSpan.classList.toggle('inactive', !newState);
    }

    // API 호출
    toggleMission(roomId, newState);
  }

  async function toggleMission(roomId, isActive) {
    try {
      // API 호출
      await callAPI("/admin/missions/active", "POST", {
        roomId,
        active: isActive,
      });

      // 상태 업데이트 (약간의 지연을 두어 DOM이 완전히 업데이트되도록)
      setTimeout(async () => {
        await updateRoomMissionStatus(roomId, isActive);
      }, 100);

      // 사용자에게 부드러운 알림
      showToast(`미션 ${isActive ? "활성화" : "비활성화"}되었습니다`, "success");
    } catch (err) {
      showToast("오류가 발생했습니다: " + err.message, "error");
    }
  }

  // 빙고 토글 버튼에서 호출
  function toggleBingoFromButton(element) {
    const roomId = element.dataset.roomId;
    const currentState = element.dataset.currentState === 'true';
    const newState = !currentState;

    // 토글 스위치 상태 업데이트
    element.dataset.currentState = newState;
    element.classList.toggle('active', newState);
    
    // 상태 텍스트 업데이트
    const statusSpan = element.nextElementSibling;
    if (statusSpan && statusSpan.classList.contains('toggle-status')) {
      statusSpan.textContent = newState ? 'ON' : 'OFF';
      statusSpan.classList.toggle('active', newState);
      statusSpan.classList.toggle('inactive', !newState);
    }

    // API 호출
    toggleBingo(roomId, newState);
  }

  async function toggleBingo(roomId, isActive) {
    try {
      console.log(`빙고 토글: roomId=${roomId}, isActive=${isActive}`);
      // API 호출
      const response = await callAPI("/bingo/active", "POST", {
        roomId,
        bingoActive: isActive,
      });
      console.log("빙고 토글 응답:", response);

      // 방 목록 새로고침하여 최신 상태 반영
      setTimeout(() => {
        fetchRooms();
      }, 500);

      showToast(`빙고 ${isActive ? "활성화" : "비활성화"}되었습니다`, "success");
    } catch (err) {
      console.error("빙고 활성화 오류:", err);
      showToast("빙고 활성화 오류: " + err.message, "error");
    }
  }

  // 투표 활성화/비활성화 토글 (버튼에서 호출)
  function toggleVoteFromButton(element) {
    const roomId = element.dataset.roomId;
    const currentState = element.dataset.currentState === 'true';
    const newState = !currentState;

    if (newState) {
      // 활성화 시 모달 열기
      openVoteTimeModal(roomId);
    } else {
      // 투표 진행 중에는 비활성화 불가 (마감될 때까지 대기)
      showToast("⏰ 투표가 진행 중입니다. 마감 시간까지 기다려주세요.", "error");
      return;
    }
  }

  // 투표 시간 설정 모달 관련 변수
  let currentVoteRoomId = null;

  // 투표 시간 모달 열기
  window.openVoteTimeModal = function(roomId) {
    console.log("openVoteTimeModal 호출, roomId:", roomId);
    currentVoteRoomId = roomId;
    document.getElementById('voteTimeInput').value = '20';
    document.getElementById('voteTimeModal').style.display = 'flex';
  }

  // 투표 시간 모달 닫기
  window.closeVoteTimeModal = function() {
    document.getElementById('voteTimeModal').style.display = 'none';
    currentVoteRoomId = null;
  }

  // 투표 활성화 확인
  window.confirmVoteActivation = async function() {
    console.log("confirmVoteActivation 호출, currentVoteRoomId:", currentVoteRoomId);
    
    if (!currentVoteRoomId) {
      showToast("방 정보를 찾을 수 없습니다. 다시 시도해주세요.", "error");
      closeVoteTimeModal();
      return;
    }
    
    const minutes = parseInt(document.getElementById('voteTimeInput').value);
    if (isNaN(minutes) || minutes < 1) {
      showToast("올바른 시간을 입력하세요 (최소 1분)", "error");
      return;
    }

    // roomId를 먼저 저장하고 모달을 닫음 (closeVoteTimeModal이 currentVoteRoomId를 null로 만들기 때문)
    const roomId = currentVoteRoomId;
    closeVoteTimeModal();
    await toggleVote(roomId, true, minutes);
  }

  async function toggleVote(roomId, isActive, minutes = null) {
    try {
      console.log(`투표 토글: roomId=${roomId}, isActive=${isActive}`);
      
      let expiresAt = null;
      if (isActive) {
        // 투표 활성화 시 먼저 리셋 (이전 투표 기록 삭제)
        try {
          await callAPI("/vote/reset", "POST", { roomId });
          console.log("✅ 이전 투표 리셋 완료");
        } catch (resetErr) {
          console.warn("투표 리셋 실패 (무시하고 계속)", resetErr);
        }
        
        // 투표 활성화 시 제한시간 설정
        const expireTime = new Date();
        expireTime.setMinutes(expireTime.getMinutes() + parseInt(minutes || 20));
        expiresAt = expireTime.toISOString();
      }
      
      // API 호출
      const response = await callAPI("/vote/activate", "POST", {
        roomId,
        voteActive: isActive,
        expiresAt
      });
      console.log("투표 토글 응답:", response);

      showToast(`투표 ${isActive ? "활성화" : "비활성화"}되었습니다`, "success");
      
      // 토글 스위치 UI 업데이트
      const toggleSwitch = document.getElementById(`voteBtn-${roomId}`);
      const statusSpan = document.getElementById(`voteStatus-${roomId}`);
      
      if (toggleSwitch) {
        toggleSwitch.dataset.currentState = String(isActive);
        if (isActive) {
          toggleSwitch.classList.add('active');
          // 투표 진행 중에는 클릭 불가
          toggleSwitch.style.opacity = '0.7';
          toggleSwitch.style.cursor = 'not-allowed';
        } else {
          toggleSwitch.classList.remove('active');
          // 비활성화 시 다시 클릭 가능
          toggleSwitch.style.opacity = '1';
          toggleSwitch.style.cursor = 'pointer';
        }
      }
      
      if (statusSpan) {
        statusSpan.textContent = isActive ? 'ON' : 'OFF';
        statusSpan.classList.toggle('active', isActive);
        statusSpan.classList.toggle('inactive', !isActive);
      }
      
      if (isActive && expiresAt) {
        // 투표 활성화 시 즉시 카운트다운 시작
        const expiresDate = new Date(expiresAt);
        startAdminVoteCountdown(roomId, expiresDate);
      } else {
        // 카운트다운 제거
        const countdownSpan = document.getElementById(`voteCountdown-${roomId}`);
        if (countdownSpan) {
          countdownSpan.textContent = '';
        }
      }
    } catch (err) {
      console.error("투표 활성화 오류:", err);
      showToast("투표 활성화 오류: " + err.message, "error");
    }
  }


  // 라이어 게임 활성화/비활성화 토글 (버튼에서 호출)
  function toggleLiarFromButton(element) {
    const roomId = element.dataset.roomId;
    const currentState = element.dataset.currentState === 'true';
    const newState = !currentState;

    // 토글 스위치 상태 업데이트
    element.dataset.currentState = newState;
    element.classList.toggle('active', newState);
    
    // 상태 텍스트 업데이트
    const statusSpan = element.nextElementSibling;
    if (statusSpan && statusSpan.classList.contains('toggle-status')) {
      statusSpan.textContent = newState ? 'ON' : 'OFF';
      statusSpan.classList.toggle('active', newState);
      statusSpan.classList.toggle('inactive', !newState);
    }

    // API 호출
    toggleLiar(roomId, newState);
  }

  async function toggleLiar(roomId, isActive) {
    try {
      console.log(`라이어 토글: roomId=${roomId}, isActive=${isActive}`);
      
      // API 호출
      const response = await callAPI("/liar/activate", "POST", {
        roomId,
        liarActive: isActive
      });
      console.log("라이어 토글 응답:", response);

      // 방 목록 새로고침하여 최신 상태 반영
      setTimeout(() => {
        fetchRooms();
      }, 500);

      showToast(`라이어 게임 ${isActive ? "활성화" : "비활성화"}되었습니다`, "success");
    } catch (err) {
      console.error("라이어 게임 활성화 오류:", err);
      showToast("라이어 게임 활성화 오류: " + err.message, "error");
    }
  }

  // 상점 활성화/비활성화 (토글에서 호출)
  window.toggleShopFromButton = async function(element) {
    const roomId = element.dataset.roomId;
    const currentState = element.dataset.currentState === "true";
    const newState = !currentState;

    // 토글 스위치 상태 업데이트
    element.dataset.currentState = newState;
    element.classList.toggle("active", newState);
    
    // 상태 텍스트 업데이트
    const statusSpan = element.nextElementSibling;
    if (statusSpan && statusSpan.classList.contains('toggle-status')) {
      statusSpan.textContent = newState ? 'ON' : 'OFF';
      statusSpan.classList.toggle('active', newState);
      statusSpan.classList.toggle('inactive', !newState);
    }
    
    await toggleShop(roomId, newState);
  };

  // 상점 활성화/비활성화
  async function toggleShop(roomId, isActive) {
    try {
      const response = await callAPI("/shop/activate", "POST", {
        roomId,
        shopActive: isActive
      });
      console.log("상점 토글 응답:", response);

      // 방 목록 새로고침하여 최신 상태 반영
      setTimeout(() => {
        fetchRooms();
      }, 500);

      showToast(`상점 ${isActive ? "활성화" : "비활성화"}되었습니다`, "success");
    } catch (err) {
      console.error("상점 활성화 오류:", err);
      showToast("상점 활성화 오류: " + err.message, "error");
    }
  }

  // 투표 메타 정보 가져와서 카운트다운 시작
  async function loadVoteMetaAndStartCountdown(roomId) {
    try {
      const voteMeta = await callAPI(`/vote/meta?roomId=${roomId}`, "GET");
      if (voteMeta.voteActive && voteMeta.expiresAt) {
        const expiresDate = new Date(voteMeta.expiresAt);
        const now = new Date();
        
        if (now < expiresDate) {
          // 아직 마감 안됨 - 카운트다운 시작
          startAdminVoteCountdown(roomId, expiresDate);
        } else {
          // 이미 마감됨 - 토글 OFF 상태로
          const toggleSwitch = document.getElementById(`voteBtn-${roomId}`);
          const statusSpan = document.getElementById(`voteStatus-${roomId}`);
          const countdownSpan = document.getElementById(`voteCountdown-${roomId}`);
          
          if (toggleSwitch) {
            toggleSwitch.classList.remove('active');
            toggleSwitch.dataset.currentState = 'false';
            // 마감 후 다시 클릭 가능하게
            toggleSwitch.style.opacity = '1';
            toggleSwitch.style.cursor = 'pointer';
          }
          if (statusSpan) {
            statusSpan.textContent = 'OFF';
            statusSpan.classList.remove('active');
            statusSpan.classList.add('inactive');
          }
          if (countdownSpan) {
            countdownSpan.textContent = '';
          }
        }
      }
    } catch (err) {
      console.warn(`투표 메타 로드 실패 (roomId: ${roomId})`, err);
    }
  }

  // 관리자 페이지 투표 카운트다운
  function startAdminVoteCountdown(roomId, expiresDate) {
    const countdownSpan = document.getElementById(`voteCountdown-${roomId}`);
    if (!countdownSpan) return;

    const updateCountdown = () => {
      const now = new Date();
      const diff = expiresDate - now;

      if (diff <= 0) {
        // 마감 시 토글 OFF + 카운트다운 제거
        const toggleSwitch = document.getElementById(`voteBtn-${roomId}`);
        const statusSpan = document.getElementById(`voteStatus-${roomId}`);
        
        if (toggleSwitch) {
          toggleSwitch.classList.remove('active');
          toggleSwitch.dataset.currentState = 'false';
          // 마감 후 다시 클릭 가능하게
          toggleSwitch.style.opacity = '1';
          toggleSwitch.style.cursor = 'pointer';
        }
        if (statusSpan) {
          statusSpan.textContent = 'OFF';
          statusSpan.classList.remove('active');
          statusSpan.classList.add('inactive');
        }
        countdownSpan.textContent = '';
        
        showToast(`투표가 마감되었습니다`, "info");
        
        // 인터벌 정리
        if (window.voteCountdownIntervals && window.voteCountdownIntervals[roomId]) {
          clearInterval(window.voteCountdownIntervals[roomId]);
          delete window.voteCountdownIntervals[roomId];
        }
        
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      let timeStr = '';
      if (hours > 0) {
        timeStr = `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      } else if (minutes > 0) {
        timeStr = `${minutes}:${String(seconds).padStart(2, '0')}`;
      } else {
        timeStr = `${seconds}초`;
      }

      countdownSpan.textContent = `⏰ ${timeStr}`;
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    
    // 인터벌 ID 저장 (나중에 정리용)
    if (!window.voteCountdownIntervals) {
      window.voteCountdownIntervals = {};
    }
    window.voteCountdownIntervals[roomId] = intervalId;
  }
  
  // 방 삭제 함수
  async function deleteRoom(roomId) {
    if (!confirm(`방 ${roomId}를 정말 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) {
      return;
    }
    
    // 비밀번호 확인
    const password = prompt('관리자 비밀번호를 입력하세요:');
    if (!password) return;
    
    try {
      // 백엔드에서 비밀번호 확인 후 삭제
      await callAPI(`/rooms/${roomId}`, "DELETE", { password });
      showToast("방이 삭제되었습니다.", "success");
      fetchRooms(); // 목록 새로고침
    } catch (err) {
      showToast("방 삭제 실패: " + err.message, "error");
    }
  }

  // 참여자 목록 표시
  async function showParticipants(roomId) {
    const participantsSection = document.getElementById(`participants-${roomId}`);
    const participantsList = participantsSection.querySelector('.participants-list');
    
    participantsSection.classList.remove('hidden');
    participantsList.innerHTML = "로딩중...";
    
    try {
      const data = await callAPI(`/participants?roomId=${roomId}`, "GET");
      const participants = data?.participants || data || [];
      
      if (participants.length === 0) {
        participantsList.innerHTML = "<p>참여자가 없습니다.</p>";
        return;
      }
      
      participantsList.innerHTML = participants.map(p => {
        const nickname = p.nickname?.S || p.nickname || "(닉네임 없음)";
        const phone = p.phone?.S || p.phone || "";
        const code = p.code?.S || p.code || "";
        const points = p.points?.N || p.points || 0;
        const gender = p.gender?.S || p.gender || "-";
        const genderIcon = gender === "M" ? "👨" : gender === "F" ? "👩" : "👤";
        const genderText = gender === "M" ? "남자" : gender === "F" ? "여자" : "";
        const genderClass = gender === "M" ? "participant-male" : gender === "F" ? "participant-female" : "";
        
        return `
          <div class="participant-item ${genderClass}">
            <div class="participant-info">
              <strong>${genderIcon} ${nickname}</strong>
              <span class="participant-code">#${code} · ${genderText}</span>
              <span class="participant-points">포인트: ${points}점</span>
            </div>
            <div class="participant-actions">
              <button class="btn-participant-points" 
                      onclick="adjustPoints('${roomId}', '${phone}', '${nickname}', ${points})"
                      title="포인트 조정"
                      style="margin-right: 8px; padding: 6px 12px; background: linear-gradient(135deg, #f7b733 0%, #fc4a1a 100%); color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px;">
                💰 포인트 조정
              </button>
              <button class="btn-participant-delete" 
                      onclick="deleteParticipant('${roomId}', '${phone}', '${nickname}')"
                      title="참여자 삭제">삭제</button>
            </div>
          </div>
        `;
      }).join('');
      
    } catch (err) {
      participantsList.innerHTML = `<p>참여자 목록 조회 실패: ${err.message}</p>`;
    }
  }

  // 참여자 목록 숨기기
  function hideParticipants(roomId) {
    const participantsSection = document.getElementById(`participants-${roomId}`);
    participantsSection.classList.add('hidden');
  }

  // 참여자 삭제
  // 포인트 조정 모달 관련 변수
  let currentAdjustmentContext = null;
  let selectedAdjustment = null;

  // 포인트 조정 모달 열기
  function adjustPoints(roomId, phone, nickname, currentPoints) {
    currentAdjustmentContext = { roomId, phone, nickname, currentPoints };
    selectedAdjustment = null;
    
    document.getElementById('modalNickname').textContent = nickname;
    document.getElementById('customAdjustment').value = '';
    document.getElementById('pointsModal').style.display = 'flex';
    
    // 모든 버튼 선택 해제
    document.querySelectorAll('.adjust-btn').forEach(btn => {
      btn.style.background = 'white';
    });
  }

  // 모달 닫기
  window.closePointsModal = function() {
    document.getElementById('pointsModal').style.display = 'none';
    currentAdjustmentContext = null;
    selectedAdjustment = null;
  }

  // 증감 버튼 클릭
  window.setAdjustment = function(adjustment) {
    if (!currentAdjustmentContext) return;
    
    selectedAdjustment = adjustment;
    document.getElementById('customAdjustment').value = adjustment;
    updatePreview();
    
    // 선택된 버튼 강조
    document.querySelectorAll('.adjust-btn').forEach(btn => {
      btn.style.background = 'white';
    });
    event.target.style.background = adjustment > 0 ? '#f0fff4' : '#fff5f5';
  }

  // 직접 입력 업데이트
  window.updateAdjustment = function() {
    const input = document.getElementById('customAdjustment').value.trim();
    
    if (!input) {
      selectedAdjustment = null;
      updatePreview();
      return;
    }
    
    const adjustment = Number(input);
    if (isNaN(adjustment) || adjustment === 0) {
      selectedAdjustment = null;
      updatePreview();
      return;
    }
    
    selectedAdjustment = adjustment;
    updatePreview();
    
    // 모든 버튼 선택 해제
    document.querySelectorAll('.adjust-btn').forEach(btn => {
      btn.style.background = 'white';
    });
  }

  // 미리보기 업데이트
  function updatePreview() {
    const previewSection = document.getElementById('previewSection');
    const previewText = document.getElementById('previewText');
    
    if (!selectedAdjustment || !currentAdjustmentContext) {
      previewSection.style.display = 'none';
      return;
    }
    
    const { nickname } = currentAdjustmentContext;
    const adjustment = selectedAdjustment;
    
    if (adjustment > 0) {
      previewText.textContent = `${nickname}님의 포인트가 +${adjustment}만큼 증가합니다`;
    } else {
      previewText.textContent = `${nickname}님의 포인트가 ${adjustment}만큼 감소합니다`;
    }
    
    previewSection.style.display = 'block';
  }

  // 적용 버튼 클릭
  window.applyAdjustment = async function() {
    if (selectedAdjustment === null) {
      showToast("증감할 값을 입력하거나 버튼을 선택하세요.", "error");
      return;
    }
    
    await executeAdjustment(selectedAdjustment);
  }

  // 실제 포인트 조정 실행
  async function executeAdjustment(adjustment) {
    if (!currentAdjustmentContext) return;
    
    const { roomId, phone, nickname } = currentAdjustmentContext;
    
    try {
      const response = await callAPI("/participants/update-points", "POST", {
        roomId,
        phone,
        adjustment: adjustment
      });
      
      const { oldPoints, newPoints } = response;
      const changeText = adjustment > 0 ? `+${adjustment}` : `${adjustment}`;
      showToast(`${nickname}님의 포인트가 ${changeText}점 조정되었습니다 (${oldPoints} → ${newPoints})`, "success");
      
      // 모달 닫기
      closePointsModal();
      
      // 참여자 목록 새로고침
      if (typeof loadParticipants === 'function') {
        loadParticipants(roomId);
      } else {
        showParticipants(roomId);
      }
    } catch (err) {
      showToast("포인트 조정 실패: " + err.message, "error");
    }
  }

  async function deleteParticipant(roomId, phone, nickname) {
    if (!confirm(`참여자 ${nickname}을(를) 정말 삭제하시겠습니까?`)) {
      return;
    }
    
    // 비밀번호 확인
    const password = prompt('관리자 비밀번호를 입력하세요:');
    if (!password) return;
    
    try {
      // 백엔드에서 비밀번호 확인 후 삭제
      await callAPI(`/participants/${roomId}/${phone}`, "DELETE", { password });
      showToast(`참여자 ${nickname}이(가) 삭제되었습니다.`, "success");
      loadParticipants(roomId); // 목록 새로고침
      loadParticipantCount(roomId); // 참여자 수 업데이트
    } catch (err) {
      showToast("참여자 삭제 실패: " + err.message, "error");
    }
  }

  // 전역 함수로 등록
  window.deleteRoom = deleteRoom;
  window.showParticipants = showParticipants;
  window.hideParticipants = hideParticipants;
  window.adjustPoints = adjustPoints;
  window.deleteParticipant = deleteParticipant;
  window.toggleMissionFromButton = toggleMissionFromButton;
  window.toggleBingoFromButton = toggleBingoFromButton;
  
  // fetchRooms 내부 함수들을 전역으로 노출
  let loadParticipantCount, loadParticipants;
  
  async function fetchRoomsInternal() {
    const roomList = document.getElementById("roomList");
    if (!roomList) return;

    try {
      const rooms = await callAPI("/rooms", "GET");
      console.log("[room response]", rooms);

      if (!rooms || rooms.length === 0) {
        roomList.innerHTML = "📭 등록된 방이 없습니다.";
        return;
      }

      roomList.innerHTML = "";

      // 방 카드를 렌더링하는 함수
      const renderRoomCard = (room) => {
        const { id, name: roomName, title } = room;
        const missionActive = room.missionActive === true || room.missionActive === "true";
        const bingoActive = room.bingoActive === true || room.bingoActive === "true";
        const voteActive = room.voteActive === true || room.voteActive === "true";
        const liarActive = room.liarActive === true || room.liarActive === "true";
        const shopActive = room.shopActive === true || room.shopActive === "true";

        const roomCard = document.createElement("div");
        roomCard.className = "room-card";
        roomCard.dataset.roomId = id; // 방 ID를 data 속성으로 저장

        const missionStatus = missionActive ? "🎯 미션 활성" : "⚪ 미션 비활성";
        const missionClass = missionActive ? "mission-active" : "mission-inactive";
        const bingoStatus = bingoActive ? "🎲 빙고 활성" : "⚪ 빙고 비활성";
        const bingoClass = bingoActive ? "mission-active" : "mission-inactive";
        const voteStatus = voteActive ? "💝 투표 활성" : "⚪ 투표 비활성";
        const voteClass = voteActive ? "mission-active" : "mission-inactive";
        const liarStatus = liarActive ? "🎭 라이어 활성" : "⚪ 라이어 비활성";
        const liarClass = liarActive ? "mission-active" : "mission-inactive";
        const shopStatus = shopActive ? "🛒 상점 활성" : "⚪ 상점 비활성";
        const shopClass = shopActive ? "mission-active" : "mission-inactive";

        roomCard.innerHTML = `
          <div class="room-header">
            <h4>방 ${title}</h4>
            <div class="room-actions">
              <button class="btn-delete" onclick="deleteRoom('${id}')" title="방 삭제">🗑️</button>
            </div>
          </div>
          
          <div class="room-info">
            <div class="info-row">
              <span class="label">참가자</span>
              <span class="value" id="count-${id}">로딩중...</span>
            </div>
          </div>
          
          <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 16px;">
            <!-- 미션 토글 -->
            <div class="toggle-container">
              <span class="toggle-label">🎯 미션</span>
              <div class="toggle-switch ${missionActive ? 'active' : ''}" 
                   data-room-id="${id}"
                   data-current-state="${missionActive}"
                   onclick="toggleMissionFromButton(this)">
                <div class="toggle-slider"></div>
              </div>
              <span class="toggle-status ${missionActive ? 'active' : 'inactive'}">${missionActive ? 'ON' : 'OFF'}</span>
            </div>
            
            <!-- 빙고 토글 -->
            <div class="toggle-container">
              <span class="toggle-label">🎲 빙고</span>
              <div class="toggle-switch ${bingoActive ? 'active' : ''}"
                   data-room-id="${id}"
                   data-current-state="${bingoActive}"
                   onclick="toggleBingoFromButton(this)">
                <div class="toggle-slider"></div>
              </div>
              <span class="toggle-status ${bingoActive ? 'active' : 'inactive'}">${bingoActive ? 'ON' : 'OFF'}</span>
            </div>
            
            <!-- 투표 토글 -->
            <div class="toggle-container">
              <span class="toggle-label">💝 투표</span>
              <div class="toggle-switch ${voteActive ? 'active' : ''}"
                   id="voteBtn-${id}"
                   data-room-id="${id}"
                   data-current-state="${voteActive}"
                   onclick="toggleVoteFromButton(this)">
                <div class="toggle-slider"></div>
              </div>
              <span class="toggle-status ${voteActive ? 'active' : 'inactive'}" id="voteStatus-${id}">${voteActive ? 'ON' : 'OFF'}</span>
              <span class="vote-countdown" id="voteCountdown-${id}"></span>
            </div>
            
            <!-- 라이어게임 토글 -->
            <div class="toggle-container">
              <span class="toggle-label">🎭 라이어</span>
              <div class="toggle-switch ${liarActive ? 'active' : ''}"
                   data-room-id="${id}"
                   data-current-state="${liarActive}"
                   onclick="toggleLiarFromButton(this)">
                <div class="toggle-slider"></div>
              </div>
              <span class="toggle-status ${liarActive ? 'active' : 'inactive'}">${liarActive ? 'ON' : 'OFF'}</span>
            </div>
            
            <!-- 상점 토글 -->
            <div class="toggle-container">
              <span class="toggle-label">🛒 상점</span>
              <div class="toggle-switch ${shopActive ? 'active' : ''}"
                   data-room-id="${id}"
                   data-current-state="${shopActive}"
                   onclick="toggleShopFromButton(this)">
                <div class="toggle-slider"></div>
              </div>
              <span class="toggle-status ${shopActive ? 'active' : 'inactive'}">${shopActive ? 'ON' : 'OFF'}</span>
            </div>
          </div>
          
          <div class="room-controls" style="margin-top: 8px;">
            <button class="btn-view-submissions"
                    onclick="location.href='admin-submissions.html?roomId=${id}'">
              📝 미션 제출 내역
            </button>
            <button class="btn-view-submissions"
                    onclick="location.href='admin-bingo.html?roomId=${id}'">
              📋 빙고 제출 내역
            </button>
            <button class="btn-view-submissions"
                    onclick="location.href='admin-votes.html?roomId=${id}'">
              💝 투표 제출 내역
            </button>
            <button class="btn-view-submissions"
                    onclick="location.href='admin-orders.html?roomId=${id}'">
              🛒 주문 내역
            </button>
          </div>
          
          <div id="participants-${id}" class="participants-section">
            <div class="participants-header">
              <h5>참여자 목록</h5>
            </div>
            <div class="participants-list"></div>
          </div>
        `;

        roomList.appendChild(roomCard);
        
        // 참여자 수와 참여자 목록을 비동기로 로드
        loadParticipantCount(id);
        loadParticipants(id);
        
        // 투표가 활성화되어 있으면 카운트다운 시작
        if (voteActive) {
          loadVoteMetaAndStartCountdown(id);
        }
      };
      
      // 참여자 수를 비동기로 로드하는 함수
      loadParticipantCount = async (roomId) => {
        try {
          const participants = await callAPI(`/participants?roomId=${roomId}`, "GET");
          const count = participants?.participants?.length || participants?.length || 0;
          const countElement = document.getElementById(`count-${roomId}`);
          if (countElement) {
            countElement.textContent = `${count}명`;
          }
        } catch (e) {
          const countElement = document.getElementById(`count-${roomId}`);
          if (countElement) {
            countElement.textContent = "0명";
          }
        }
      };
      
      // 참여자 목록을 로드하는 함수
      loadParticipants = async (roomId) => {
        const participantsSection = document.getElementById(`participants-${roomId}`);
        const participantsList = participantsSection.querySelector('.participants-list');
        
        participantsList.innerHTML = "로딩중...";
        
        try {
          const data = await callAPI(`/participants?roomId=${roomId}`, "GET");
          const participants = data?.participants || data || [];
          
          if (participants.length === 0) {
            participantsList.innerHTML = "<p>참여자가 없습니다.</p>";
            return;
          }
          
          participantsList.innerHTML = participants.map(p => {
            const nickname = p.nickname?.S || p.nickname || "(닉네임 없음)";
            const phone = p.phone?.S || p.phone || "";
            const code = p.code?.S || p.code || "";
            const points = p.points?.N || p.points || 0;
            const gender = p.gender?.S || p.gender || "-";
            const genderIcon = gender === "M" ? "👨" : gender === "F" ? "👩" : "👤";
            const genderText = gender === "M" ? "남자" : gender === "F" ? "여자" : "";
            const genderClass = gender === "M" ? "participant-male" : gender === "F" ? "participant-female" : "";
            const profileImageUrl = p.profileImageUrl?.S || p.profileImageUrl || null;
            
            return `
              <div class="participant-item ${genderClass}" style="display: flex; align-items: center; gap: 12px;">
                ${profileImageUrl ? `<img src="${encodeURI(profileImageUrl)}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; box-shadow: 0 2px 4px rgba(0,0,0,0.2);" alt="프로필">` : `<div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%); display: flex; align-items: center; justify-content: center; font-size: 18px; color: white; font-weight: bold;">${nickname.charAt(0)}</div>`}
                <div class="participant-info" style="flex: 1;">
                  <div class="participant-code">${nickname} (코드: ${code}) · ${genderText}</div>
                  <div class="participant-points">포인트: ${points}점</div>
                </div>
                <button class="btn-participant-points" onclick="adjustPoints('${roomId}', '${phone}', '${nickname}', ${points})" style="margin-right: 8px; padding: 6px 12px; background: linear-gradient(135deg, #f7b733 0%, #fc4a1a 100%); color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px;">
                  💰 포인트 조정
                </button>
                <button class="btn-participant-delete" onclick="deleteParticipant('${roomId}', '${phone}', '${nickname}')">
                  삭제
                </button>
              </div>
            `;
          }).join('');
        } catch (err) {
          console.error("참여자 목록 로딩 실패:", err);
          participantsList.innerHTML = "❌ 참여자 목록을 불러오지 못했습니다.";
        }
      };
      
      // 모든 방 카드를 먼저 렌더링
      rooms.forEach(renderRoomCard);
    } catch (err) {
      console.error("방 목록 오류:", err);
      roomList.innerHTML = "❌ 방 목록을 불러오지 못했습니다.";
    }
  }
  
  // fetchRooms 함수는 위에서 이미 정의됨
  
  // 전역으로 노출
  window.loadParticipantCount = loadParticipantCount;
  window.loadParticipants = loadParticipants;
  window.toggleVoteFromButton = toggleVoteFromButton;
  window.toggleLiarFromButton = toggleLiarFromButton;

  // ✅ 페이지 로드시 방 목록 로딩
  document.addEventListener("DOMContentLoaded", () => {
    fetchRooms();
    
    // 관리자 페이지 폴링 (30초마다 방 목록과 참여자 수 새로고침)
    setInterval(() => {
      console.log("🔄 관리자 폴링: 방 목록 업데이트 중...");
      fetchRooms();
    }, 30000);
    
    // 탭 포커스 시 즉시 새로고침
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        console.log("👀 관리자 탭 포커스 - 방 목록 새로고침");
        fetchRooms();
      }
    });
  });
  
  // 전역 할로윈 테마 토글
  window.toggleGlobalHalloween = async function(element) {
    const currentState = element.dataset.currentState === "true";
    const newState = !currentState;

    // 토글 스위치 상태 업데이트
    element.dataset.currentState = newState;
    element.classList.toggle("active", newState);
    
    // 상태 텍스트 업데이트
    const statusText = document.getElementById('globalHalloweenStatus');
    if (statusText) {
      statusText.textContent = newState ? 'ON' : 'OFF';
      statusText.style.color = newState ? '#4caf50' : '#999';
    }
    
    try {
      await callAPI("/halloween/activate", "POST", {
        halloweenActive: newState
      });
      
      showToast(`🎃 전역 할로윈 테마 ${newState ? '활성화' : '비활성화'} 완료`, "success");
      
      // 현재 페이지에 즉시 테마 적용
      if (newState) {
        document.body.classList.add('halloween-theme', 'admin-page');
      } else {
        document.body.classList.remove('halloween-theme', 'admin-page');
      }
    } catch (err) {
      console.error("할로윈 테마 활성화 오류:", err);
      showToast("할로윈 테마 활성화 오류: " + err.message, "error");
      
      // 오류 시 롤백
      element.dataset.currentState = currentState;
      element.classList.toggle("active", currentState);
      if (statusText) {
        statusText.textContent = currentState ? 'ON' : 'OFF';
        statusText.style.color = currentState ? '#4caf50' : '#999';
      }
    }
  };
  
  // 전역 테마 로드
  async function loadGlobalTheme() {
    try {
      const theme = await callAPI("/theme", "GET");
      const halloweenActive = theme.halloweenActive === true;
      
      // 토글 상태 업데이트
      const toggle = document.getElementById('globalHalloweenToggle');
      const status = document.getElementById('globalHalloweenStatus');
      if (toggle) {
        toggle.dataset.currentState = halloweenActive;
        toggle.classList.toggle('active', halloweenActive);
      }
      if (status) {
        status.textContent = halloweenActive ? 'ON' : 'OFF';
        status.style.color = halloweenActive ? '#4caf50' : '#999';
      }
      
      // 테마 적용
      if (halloweenActive) {
        document.body.classList.add('halloween-theme', 'admin-page');
      } else {
        document.body.classList.remove('halloween-theme', 'admin-page');
      }
    } catch (err) {
      console.error("전역 테마 로드 실패:", err);
    }
  }
  
  // 페이지 로드 시 테마 로드
  loadGlobalTheme();
  