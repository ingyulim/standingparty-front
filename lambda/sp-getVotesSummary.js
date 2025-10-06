// ✅ Lambda: sp-getVotesSummary.js
const { DynamoDBClient, QueryCommand } = require("@aws-sdk/client-dynamodb");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  console.log("📥 [sp-getVotesSummary] invoked");
  const roomId = event.queryStringParameters?.roomId;

  if (!roomId) {
    return {
      statusCode: 400,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "roomId is required" }),
    };
  }

  const pk = `ROOM#${roomId}`;

  try {
    // ✅ 1. 전체 투표 기록 불러오기
    const voteRes = await client.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :skPrefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":skPrefix": { S: "VOTE#" },
        },
      })
    );

    const votes = voteRes.Items.map(unmarshall);

    // ✅ 2. 받은 투표 수 계산
    const voteMap = {};
    for (const v of votes) {
      const toPhone = v.toPhone;
      if (!voteMap[toPhone]) {
        voteMap[toPhone] = 1;
      } else {
        voteMap[toPhone]++;
      }
    }

    // ✅ 3. 참여자 목록 조회
    const userRes = await client.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :skPrefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":skPrefix": { S: "USER#" },
        },
      })
    );

    const users = userRes.Items.map(unmarshall);

    // ✅ 4. 참여자별 받은 하트 수 반환
    const summary = users.map(u => ({
      phone: u.phone,
      code: u.code,
      gender: u.gender,
      nickname: u.nickname,
      profileImageUrl: u.profileImageUrl || null,
      heartCount: voteMap[u.phone] || 0
    }));

    // ✅ 5. 원본 투표 데이터도 함께 반환
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        summary,
        votes
      }),
    };
  } catch (err) {
    console.error("❌ Error in sp-getVotesSummary:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
