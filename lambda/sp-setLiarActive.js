const { DynamoDBClient, UpdateItemCommand } = require("@aws-sdk/client-dynamodb");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });

exports.handler = async (event) => {
  const { roomId, liarActive } = JSON.parse(event.body);

  const command = new UpdateItemCommand({
    TableName: process.env.TABLE_NAME,
    Key: {
      PK: { S: `ROOM#${roomId}` },
      SK: { S: "METADATA" }
    },
    UpdateExpression: "SET liarActive = :l",
    ExpressionAttributeValues: {
      ":l": { BOOL: liarActive }
    }
  });

  await dbClient.send(command);

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Liar game activation updated." })
  };
};
