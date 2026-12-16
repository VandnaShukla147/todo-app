@phase1 @e5 @api @bdd
Feature: Robust and safe task reorder (E5)
  Reorder must be validated, reject unknown or duplicate IDs, and be atomic.

  Background:
    Given the API base URL is configured
    And there are existing todos:
      | title  |
      | One    |
      | Two    |
      | Three  |

  @positive @regression
  Scenario: Reorder updates sort order when all ids are provided exactly once
    Given I retrieve the current todo ids
    When I send a PUT request to "/api/todos/reorder" with JSON body containing orderedIds reversed
    Then the response status should be 200
    And the response JSON should include success true
    And the response JSON should include orderedIds matching the request
    When I send a GET request to "/api/todos"
    Then the response status should be 200
    And the todos should be returned in the new order

  @negative @regression
  Scenario: Reorder rejects duplicate ids
    Given I retrieve the current todo ids
    When I send a PUT request to "/api/todos/reorder" with JSON body containing duplicate ids
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"

  @negative @regression
  Scenario: Reorder rejects unknown ids
    Given I retrieve the current todo ids
    When I send a PUT request to "/api/todos/reorder" with JSON body containing an unknown id
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error details should include unknownIds

  @negative @regression
  Scenario: Reorder rejects when not all existing ids are provided
    Given I retrieve the current todo ids
    When I send a PUT request to "/api/todos/reorder" with JSON body missing one id
    Then the response status should be 409
    And the response JSON should match the error envelope
    And the error code should be "CONFLICT"
    And the error details should include missingIds

  @negative @regression
  Scenario: Reorder rejects non-array orderedIds
    When I send a PUT request to "/api/todos/reorder" with JSON body:
      """
      {"orderedIds":"1,2,3"}
      """
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"

  @negative @boundary @regression
  Scenario Outline: Reorder rejects invalid id values
    When I send a PUT request to "/api/todos/reorder" with JSON body:
      """
      {"orderedIds": <orderedIds_json>}
      """
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"

    Examples:
      | orderedIds_json               |
      | [0,1,2]                       |
      | [-1,1,2]                      |
      | [1,"2",3]                    |
      | [1,2,null]                    |
