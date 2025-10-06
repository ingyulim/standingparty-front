// ✅ Lambda: sp-getParticipants.js (profileImageUrl 포함)
const { DynamoDBClient, QueryCommand } = require("@aws-sdk/client-dynamodb");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {
  console.log("### sp-getParticipants invoked");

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
    const result = await client.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :skPrefix)",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
          ":skPrefix": { S: "USER#" },
        },
      })
    );

    const participants = (result.Items || []).map(item => {
      const data = unmarshall(item);
      return {
        phone: data.phone,
        nickname: data.nickname,
        gender: data.gender,
        code: data.code,
        points: data.points || 0,
        profileImageUrl: data.profileImageUrl || null
      };
    });

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(participants),
    };
  } catch (err) {
    console.error("DynamoDB query error:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};