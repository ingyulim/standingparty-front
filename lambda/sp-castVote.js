// ✅ Lambda: sp-castVote.js
// 기능: 이성에게만 투표 가능, 중복 투표 방지, 하트 기록, 포인트 증가, 라이어게임 대비 기록

const { 
    DynamoDBClient, 
    GetItemCommand, 
    PutItemCommand, 
    QueryCommand, 
    UpdateItemCommand 
  } = require("@aws-sdk/client-dynamodb");
  
  const client = new DynamoDBClient({ region: "ap-northeast-2" });
  const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
  
  exports.handler = async (event) => {
    console.log("[sp-castVote] invoked ✅");
  
    try {
      const body = JSON.parse(event.body || "{}");
      const { roomId, fromPhone, toCode } = body;
  
      if (!roomId || !fromPhone || !toCode) {
        return {
          statusCode: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "roomId, fromPhone, toCode 모두 필요합니다." })
        };
      }
  
      const pk = `ROOM#${roomId}`;
      const fromSK = `USER#${fromPhone}`;
  
      // 1. 본인 정보 조회
      const fromRes = await client.send(new GetItemCommand({
        TableName: TABLE_NAME,
        Key: { PK: { S: pk }, SK: { S: fromSK } }
      }));
  
      if (!fromRes.Item) throw new Error("투표자 정보가 존재하지 않습니다.");
      const fromGender = fromRes.Item.gender?.S;
      const fromCode = fromRes.Item.code?.S;
      if (!fromGender || !fromCode) throw new Error("투표자의 성별 또는 코드가 없습니다.");
  
      // 2. 전체 유저 중 toCode 찾기
      const userList = await client.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :skPrefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":skPrefix": { S: "USER#" }
        }
      }));
  
      const toUser = userList.Items.find(i => i.code?.S === toCode);
      if (!toUser) throw new Error("대상 사용자가 존재하지 않습니다.");
  
      const toPhone = toUser.phone?.S;
      const toGender = toUser.gender?.S;
      if (!toPhone || !toGender) throw new Error("대상자의 휴대폰 또는 성별이 없습니다.");
  
      // 3. 성별이 같은 경우 차단
      if (fromGender === toGender) {
        return {
          statusCode: 403,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "같은 성별에게는 투표할 수 없습니다." })
        };
      }
  
      // 4. 중복 투표 방지 (이미 투표한 적이 있는지 확인)
      const existingVotes = await client.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":prefix": { S: `VOTE#${fromPhone}#` }
        }
      }));
  
      if (existingVotes.Items && existingVotes.Items.length > 0) {
        return {
          statusCode: 409,
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ error: "이미 투표를 완료했습니다. 한 번만 투표할 수 있습니다." })
        };
      }
  
      // 5. 투표 기록 저장
      const voteSK = `VOTE#${fromPhone}#${toPhone}`;
      await client.send(new PutItemCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: { S: pk },
          SK: { S: voteSK },
          fromPhone: { S: fromPhone },
          fromCode: { S: fromCode },
          toPhone: { S: toPhone },
          toCode: { S: toCode },
          createdAt: { S: new Date().toISOString() }
        }
      }));
  
      // 6. to 사용자 포인트 +10점 증가
      const toSK = `USER#${toPhone}`;
      await client.send(new UpdateItemCommand({
        TableName: TABLE_NAME,
        Key: { PK: { S: pk }, SK: { S: toSK } },
        UpdateExpression: "SET points = if_not_exists(points, :zero) + :inc",
        ExpressionAttributeValues: {
          ":zero": { N: "0" },
          ":inc": { N: "10" }
        }
      }));
  
      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ success: true, message: "투표 성공", toPhone, pointsAdded: 10 })
      };
    } catch (err) {
      console.error("[sp-castVote] error ❌", err);
      return {
        statusCode: 500,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: err.message })
      };
    }
  };
  