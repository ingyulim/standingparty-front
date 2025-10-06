const { DynamoDBClient, UpdateItemCommand, GetItemCommand } = require("@aws-sdk/client-dynamodb");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { roomId, bingoActive, bingoId = "DEFAULT" } = body;

    console.log("받은 요청:", { roomId, bingoActive, bingoId });

    if (!roomId || typeof bingoActive !== "boolean") {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "roomId와 bingoActive(boolean)는 필수입니다." })
      };
    }

    const command = new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: `ROOM#${roomId}` },
        SK: { S: "METADATA" }
      },
      UpdateExpression: "SET bingoActive = :active, bingoId = :bingoId",
      ExpressionAttributeValues: {
        ":active": { BOOL: bingoActive },
        ":bingoId": { S: bingoId }
      },
      ReturnValues: "ALL_NEW"  // 업데이트 후 값 반환
    });

    const result = await dbClient.send(command);
    console.log("업데이트 결과:", JSON.stringify(result.Attributes));

    // 저장 확인을 위해 다시 읽어보기
    const getCommand = new GetItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: `ROOM#${roomId}` },
        SK: { S: "METADATA" }
      }
    });

    const getResult = await dbClient.send(getCommand);
    console.log("저장 확인:", JSON.stringify(getResult.Item));

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ 
        message: "빙고 활성화 설정 완료",
        bingoActive: getResult.Item?.bingoActive?.BOOL 
      })
    };
  } catch (err) {
    console.error("bingoActive 설정 오류:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "서버 오류: 빙고 활성화 실패", error: err.message })
    };
  }
};