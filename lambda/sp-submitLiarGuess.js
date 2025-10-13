const {
    DynamoDBClient,
    QueryCommand,
    GetItemCommand,
    PutItemCommand,
    UpdateItemCommand
  } = require("@aws-sdk/client-dynamodb");
  
  const client = new DynamoDBClient({ region: "ap-northeast-2" });
  const TABLE_NAME = process.env.TABLE_NAME;
  
  exports.handler = async (event) => {
    console.log("[sp-submitLiarGuess] 시작");
    
    try {
      const { roomId, guesserPhone, guessedCode } = JSON.parse(event.body || "{}");
      
      console.log("받은 요청:", { roomId, guesserPhone, guessedCode });
  
      if (!roomId || !guesserPhone || !guessedCode) {
        console.log("❌ 필수 파라미터 누락");
        return {
          statusCode: 400,
          body: JSON.stringify({ error: "roomId, guesserPhone, guessedCode required" })
        };
      }
  
      const pk = `ROOM#${roomId}`;
  
      // 1. 모든 참여자 조회하여 guessedCode로 전화번호 찾기
      console.log("참여자 조회 시작 - roomId:", roomId, "guessedCode:", guessedCode);
      
      const usersRes = await client.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":prefix": { S: "USER#" }
        }
      }));
      
      console.log("조회된 참여자 수:", usersRes.Items?.length || 0);
      
      // 본인 코드 확인
      const myUser = usersRes.Items?.find(item => item.phone?.S === guesserPhone);
      const myCode = myUser?.code?.S;
      
      if (guessedCode === myCode) {
        console.log("❌ 본인 코드 입력 차단:", guessedCode);
        return {
          statusCode: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "본인 코드는 입력할 수 없습니다." })
        };
      }
      
      // code 필드가 guessedCode와 일치하는 사람 찾기
      const guessedUser = usersRes.Items?.find(item => item.code?.S === guessedCode);
      
      if (!guessedUser) {
        console.log("❌ 해당 코드의 참여자를 찾을 수 없음:", guessedCode);
        console.log("존재하는 코드들:", usersRes.Items?.map(item => item.code?.S));
        return {
          statusCode: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "존재하지 않는 코드입니다" })
        };
      }
      
      const guessedPhone = guessedUser.phone?.S;
      console.log("추측한 사람의 전화번호:", guessedPhone);
  
      // 2. 투표 기록 확인: guessedPhone이 guesserPhone에게 투표했는지
      const voteKey = {
        PK: { S: pk },
        SK: { S: `VOTE#${guessedPhone}#${guesserPhone}` }
      };
      
      console.log("투표 기록 확인 중:", voteKey);
  
      const voteRes = await client.send(new GetItemCommand({
        TableName: TABLE_NAME,
        Key: voteKey
      }));
      
      console.log("투표 기록 존재 여부:", !!voteRes.Item);
      if (voteRes.Item) {
        console.log("투표 기록 상세:", JSON.stringify(voteRes.Item));
      }
  
      const isCorrect = !!voteRes.Item;
  
      // ✅ 포인트 업데이트
      const guesserKey = {
        PK: { S: pk },
        SK: { S: `USER#${guesserPhone}` }
      };
      const guessedKey = {
        PK: { S: pk },
        SK: { S: `USER#${guessedPhone}` }  // 코드가 아니라 전화번호 사용
      };
  
      console.log("정답 여부:", isCorrect ? "✅ 정답" : "❌ 오답");
      
      let guesserPoints = 0;
      let guessedPoints = 0;
      
      if (isCorrect) {
        // 둘 다 +10점
        guesserPoints = 10;
        guessedPoints = 10;
        
        console.log("포인트 업데이트: 양쪽 +10점");
        
        await client.send(new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: guesserKey,
          UpdateExpression: "SET points = if_not_exists(points, :zero) + :inc",
          ExpressionAttributeValues: {
            ":inc": { N: "10" },
            ":zero": { N: "0" }
          }
        }));
  
        await client.send(new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: guessedKey,
          UpdateExpression: "SET points = if_not_exists(points, :zero) + :inc",
          ExpressionAttributeValues: {
            ":inc": { N: "10" },
            ":zero": { N: "0" }
          }
        }));
      } else {
        // guesser: +0, guessed: +20점
        guesserPoints = 0;
        guessedPoints = 20;
        
        console.log("포인트 업데이트: 추측 실패, 상대방 +20점");
        
        await client.send(new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: guessedKey,
          UpdateExpression: "SET points = if_not_exists(points, :zero) + :bonus",
          ExpressionAttributeValues: {
            ":bonus": { N: "20" },
            ":zero": { N: "0" }
          }
        }));
      }
      
      console.log("✅ 라이어 게임 완료:", { correct: isCorrect, guesserPoints, guessedPoints });
  
      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ 
          correct: isCorrect,
          guesserPoints,
          guessedPoints
        })
      };
    } catch (err) {
      console.error("라이어게임 제출 오류:", err);
      return {
        statusCode: 500,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: err.message })
      };
    }
  };
  