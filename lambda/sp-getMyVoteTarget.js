// ✅ Lambda: sp-getMyVoteTarget.js
const { DynamoDBClient, QueryCommand } = require("@aws-sdk/client-dynamodb");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  try {
    const roomId = event.queryStringParameters?.roomId;
    const fromPhone = event.queryStringParameters?.fromPhone;

    if (!roomId || !fromPhone) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId and fromPhone are required" }),
      };
    }

    const pk = `ROOM#${roomId}`;
    const skPrefix = `VOTE#${fromPhone}#`;

    const queryRes = await client.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :skPrefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":skPrefix": { S: skPrefix },
        },
      })
    );

    const votes = queryRes.Items.map(unmarshall);
    if (votes.length === 0) {
      return {
        statusCode: 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ voted: false }),
      };
    }

    // 1명만 투표했을 테니 첫 번째 값만 반환
    const { toCode, createdAt } = votes[0];
    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        voted: true,
        toCode,
        createdAt,
      }),
    };
  } catch (err) {
    console.error("sp-getMyVoteTarget error", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
