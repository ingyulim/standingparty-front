const { DynamoDBClient, QueryCommand, GetItemCommand } = require("@aws-sdk/client-dynamodb");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  try {
    console.log("📥 이벤트 수신:", JSON.stringify(event));

    const roomId = event.queryStringParameters?.roomId;
    console.log("📌 받은 roomId:", roomId);

    if (!roomId) {
      console.log("❌ roomId 누락됨");
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "roomId는 필수입니다." })
      };
    }

    // 1️⃣ 제출 내역 가져오기
    const command = new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk and begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": { S: `ROOM#${roomId}` },
        ":prefix": { S: "SUBMIT#" }
      }
    });

    const result = await dbClient.send(command);
    console.log("📦 DynamoDB 조회 결과:", JSON.stringify(result));

    const items = result.Items?.map((item) => unmarshall(item)) || [];
    console.log("📋 파싱된 Items:", items);

    // 2️⃣ 각 제출 항목마다 닉네임 조회
    const submissions = [];
    for (const item of items) {
      const parts = item.SK.split("#");
      if (parts.length >= 4 && parts[0] === "SUBMIT") {
        const [, row, col, phone] = parts;

        console.log(`🔍 닉네임 조회 시도: PK=ROOM#${roomId}, SK=USER#${phone}`);

        let nickname = null;
        try {
          const participantCommand = new GetItemCommand({
            TableName: TABLE_NAME,
            Key: {
              PK: { S: `ROOM#${roomId}` },
              SK: { S: `USER#${phone}` }  // 또는 PARTICIPANT#${phone} 이면 수정 필요
            }
          });

          const participantResult = await dbClient.send(participantCommand);
          console.log(`📦 참여자 조회 결과 (${phone}):`, JSON.stringify(participantResult));

          if (participantResult.Item) {
            const participant = unmarshall(participantResult.Item);
            nickname = participant.nickname || null;
          } else {
            console.log(`⚠️ 닉네임 조회 실패 - 결과 없음 (${phone})`);
          }
        } catch (err) {
          console.error(`❌ 닉네임 조회 중 오류 (phone: ${phone})`, err);
        }

        submissions.push({
          phone,
          row,
          col,
          answer: item.answer || "",
          photoUrl: item.photoUrl || null,
          nickname: nickname || "(닉네임 없음)",
          timestamp: item.timestamp || null
        });
      }
    }

    console.log("✅ 최종 반환 데이터:", submissions);

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ submissions })
    };
  } catch (err) {
    console.error("❌ 제출 내역 조회 실패:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "서버 오류", error: err.message })
    };
  }
};
