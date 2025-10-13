// sp-getVoteMeta.js
const { DynamoDBClient, GetItemCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {
  try {
    const roomId = event.queryStringParameters?.roomId;

    if (!roomId) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId required" }),
      };
    }

    // METADATA 아이템 가져오기 (다른 메타데이터들과 통일)
    const data = await client.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: `ROOM#${roomId}` },
        SK: { S: "METADATA" }
      }
    }));

    const item = data.Item || {};
    const voteActive = item.voteActive?.BOOL || false;
    const expiresAt = item.expiresAt?.S || null;

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        voteActive,
        expiresAt
      }),
    };
  } catch (err) {
    console.error("Error in getVoteMeta:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
